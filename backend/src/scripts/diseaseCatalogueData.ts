export interface SeedDiseaseCategory {
  displayOrder: number;
  slug: string;
  name: string;
  illustrationKey: string;
  shortDescription: string;
  description: string;
}

export interface SeedParameterSpec {
  parameterCode: string;
  name: string;
  abbreviation?: string;
  description: string;
  unit?: string;
  specimenType: string;
  methodology?: string;
  referenceRangeNote: string;
  interpretationNotes?: string;
}

export interface SeedParameterGroupSpec {
  groupId: string;
  title: string;
  sampleType: string;
  parameters: SeedParameterSpec[];
}

export interface SeedTestSpec {
  code: string;
  displayName?: string;
  shortName: string;
  aliases: string[];
  diseaseCategorySlug: string;
  displayOrderInCategory: number;
  testType: 'INDIVIDUAL' | 'PANEL' | 'COMBINED_PANEL';
  sampleType: string;
  fastingRequired: boolean;
  fastingHours?: number;
  preparation: string;
  shortDescription: string;
  aboutTest: string;
  clinicalPurpose: string;
  indications: string[];
  whatItMeasures: string;
  generalResultInformation: string;
  limitations: string;
  referenceUrl: string;
  expectedTitleKeywords: string[];
  manualReviewNote?: string;
  parameterGroups: SeedParameterGroupSpec[];
}

export const DISEASE_CATEGORIES: SeedDiseaseCategory[] = [
  {
    displayOrder: 1,
    slug: 'blood-disorders-anemia',
    name: 'Blood Disorders & Anemia',
    illustrationKey: 'blood-disorders',
    shortDescription: 'Screening for anemia, iron stores, red and white blood cells, and blood cell markers.',
    description:
      'Explore laboratory tests used to evaluate blood cell counts, hemoglobin levels, iron storage, and inflammatory markers associated with anemia and blood-related conditions.',
  },
  {
    displayOrder: 2,
    slug: 'diabetes-blood-sugar-disorders',
    name: 'Diabetes & Blood Sugar Disorders',
    illustrationKey: 'diabetes-care',
    shortDescription: 'Fasting, post-meal, random glucose, and 3-month HbA1c glycemic monitoring.',
    description:
      'Explore blood glucose and glycated hemoglobin (HbA1c) tests used to assess blood sugar control and support diabetes evaluation and monitoring.',
  },
  {
    displayOrder: 3,
    slug: 'thyroid-disorders',
    name: 'Thyroid Disorders',
    illustrationKey: 'thyroid-care',
    shortDescription: 'TSH, total thyroid hormones (T3, T4), and free thyroid panels (FT3, FT4).',
    description:
      'Explore laboratory tests used to assess thyroid function and support the evaluation and monitoring of thyroid-related conditions.',
  },
  {
    displayOrder: 4,
    slug: 'liver-diseases',
    name: 'Liver Diseases',
    illustrationKey: 'liver-care',
    shortDescription: 'Hepatic enzyme and protein panels to assess liver health and biliary function.',
    description:
      'Explore liver function panels and targeted enzyme assays that help clinicians evaluate liver cell integrity, bilirubin metabolism, and protein synthesis.',
  },
  {
    displayOrder: 5,
    slug: 'kidney-renal-disorders',
    name: 'Kidney & Renal Disorders',
    illustrationKey: 'kidney-care',
    shortDescription: 'Renal filtration, serum creatinine, electrolytes, and uric acid screening.',
    description:
      'Explore kidney function profiles, creatinine, and uric acid tests designed to support renal filtration assessment and metabolic waste clearance evaluation.',
  },
  {
    displayOrder: 6,
    slug: 'combined-liver-kidney-assessment',
    name: 'Combined Liver & Kidney Assessment',
    illustrationKey: 'liver-kidney',
    shortDescription: 'Integrated hepatic and renal biochemistry assessment in a single combined panel.',
    description:
      'Explore combined liver and kidney biochemistry testing used during preventive health reviews, chronic medication monitoring, and systemic organ evaluation.',
  },
  {
    displayOrder: 7,
    slug: 'cholesterol-cardiovascular-risk-disorders',
    name: 'Cholesterol & Cardiovascular Risk Disorders',
    illustrationKey: 'heart-lipid',
    shortDescription: 'Standard and extended lipid fractions to review cholesterol and cardiovascular markers.',
    description:
      'Explore cholesterol and lipid profile panels that measure triglycerides, HDL, LDL, and extended cardiovascular risk biomarkers.',
  },
  {
    displayOrder: 8,
    slug: 'urinary-tract-kidney-infections',
    name: 'Urinary Tract & Kidney Infections',
    illustrationKey: 'urinary-care',
    shortDescription: 'Routine urinalysis and microbiological urine culture with sensitivity assessment.',
    description:
      'Explore urine examination and culture tests used to identify urinary tract abnormalities, white blood cells, and bacterial growth patterns.',
  },
  {
    displayOrder: 9,
    slug: 'fertility-reproductive-hormonal-disorders',
    name: 'Fertility & Reproductive Hormonal Disorders',
    illustrationKey: 'fertility-hormones',
    shortDescription: 'Reproductive and pregnancy hormone assessments including Beta HCG, Prolactin, and Testosterone.',
    description:
      'Explore endocrine assays supporting pregnancy confirmation, pituitary hormone review, menstrual or fertility evaluation, and androgen balance assessment.',
  },
  {
    displayOrder: 10,
    slug: 'infectious-communicable-diseases',
    name: 'Infectious & Communicable Diseases',
    illustrationKey: 'infectious-screening',
    shortDescription: 'Targeted viral, serological, and enteric fever screening assays.',
    description:
      'Explore laboratory screening tests for HIV, Hepatitis B, Hepatitis C, and typhoid fever antibodies performed under strict biosafety and confidentiality protocols.',
  },
  {
    displayOrder: 11,
    slug: 'inflammatory-autoimmune-diseases',
    name: 'Inflammatory & Autoimmune Diseases',
    illustrationKey: 'autoimmune-care',
    shortDescription: 'Quantitative CRP and Rheumatoid Factor markers for systemic inflammation.',
    description:
      'Explore quantitative inflammatory and autoimmune biomarkers used alongside clinical examination to evaluate joint symptoms and systemic inflammation.',
  },
  {
    displayOrder: 12,
    slug: 'vitamin-deficiency-bone-health',
    name: 'Vitamin Deficiency & Bone Health',
    illustrationKey: 'vitamin-bone',
    shortDescription: 'Essential micronutrient testing for Vitamin D (25-OH) and Vitamin B12.',
    description:
      'Explore vitamin assays supporting bone mineralization review, nerve health, fatigue assessment, and nutritional deficiency monitoring.',
  },
  {
    displayOrder: 13,
    slug: 'allergy-immunological-disorders',
    name: 'Allergy & Immunological Disorders',
    illustrationKey: 'allergy-immunity',
    shortDescription: 'Total serum Immunoglobulin E (IgE) antibody screening.',
    description:
      'Explore immunological testing focused on circulating IgE antibodies involved in allergic hypersensitivity and atopic responses.',
  },
  {
    displayOrder: 14,
    slug: 'blood-group-transfusion-testing',
    name: 'Blood Group & Transfusion Testing',
    illustrationKey: 'blood-grouping',
    shortDescription: 'ABO blood group and Rh(D) factor typing for clinical and surgical readiness.',
    description:
      'Explore ABO and Rh factor typing used for pre-surgical documentation, antenatal records, and safe transfusion compatibility workflows.',
  },
  {
    displayOrder: 15,
    slug: 'adrenal-hormonal-disorders',
    name: 'Adrenal & Hormonal Disorders',
    illustrationKey: 'adrenal-hormones',
    shortDescription: 'Serum cortisol assessment for adrenal function and diurnal stress hormone review.',
    description:
      'Explore adrenal gland hormone testing used to evaluate cortisol rhythm and support endocrine assessment with morning-timed sampling.',
  },
];

const noteVar = 'Reference intervals vary by laboratory methodology, analyzers, age, and sex.';

export const DISEASE_TEST_SPECS: SeedTestSpec[] = [
  // Category 1: Blood Disorders & Anemia (5)
  {
    code: 'FR-T-001',
    shortName: 'CBC',
    aliases: ['Complete Blood Count', 'CBC', 'Hemogram', 'Blood Count'],
    diseaseCategorySlug: 'blood-disorders-anemia',
    displayOrderInCategory: 1,
    testType: 'PANEL',
    sampleType: 'EDTA Whole Blood',
    fastingRequired: false,
    preparation: 'No special fasting is required. Stay hydrated before venous blood collection.',
    shortDescription:
      'Evaluates red blood cells, white blood cells, hemoglobin, hematocrit, and platelets to assess overall blood health.',
    aboutTest:
      'A Complete Blood Count (CBC) provides a quantitative overview of the cellular components circulating in your blood. It helps clinicians screen for anemia, infection response, inflammation, and platelet disorders alongside clinical history.',
    clinicalPurpose:
      'Physicians recommend a CBC during routine preventive checkups, persistent fatigue, suspected infections, easy bruising, or before medical procedures.',
    indications: [
      'Unexplained weakness, fatigue, or pale skin',
      'Evaluation of fever or suspected bacterial/viral infection',
      'Monitoring response to iron supplementation or ongoing therapies',
    ],
    whatItMeasures:
      'Measures Hemoglobin, Red Blood Cell (RBC) indices (MCV, MCH, MCHC, RDW), Total and Differential White Blood Cell counts, and Platelet parameters.',
    generalResultInformation:
      'Lower hemoglobin or RBC counts may warrant evaluation for nutritional anemia, while elevated WBC counts may reflect an immune response. Values should always be interpreted by a clinician.',
    limitations:
      'A CBC identifies patterns in blood cell counts but does not establish a standalone cause without follow-up testing such as ferritin or peripheral smear review.',
    referenceUrl: 'https://agilusdiagnostics.com/package/new-delhi/100002266/cbc-complete-blood-count',
    expectedTitleKeywords: ['cbc', 'complete blood count'],
    parameterGroups: [
      {
        groupId: 'cbc-rbc',
        title: 'Complete Blood Count (RBC, WBC & Platelets)',
        sampleType: 'EDTA Whole Blood',
        parameters: [
          { parameterCode: 'CBC-HB', name: 'Hemoglobin', abbreviation: 'Hb', description: 'Oxygen-carrying protein inside red blood cells.', unit: 'g/dL', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
          { parameterCode: 'CBC-RBC', name: 'Red Blood Cell Count', abbreviation: 'RBC', description: 'Total number of red blood cells per volume of blood.', unit: 'million/µL', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
          { parameterCode: 'CBC-HCT', name: 'Hematocrit (PCV)', abbreviation: 'PCV', description: 'Percentage of blood volume occupied by red blood cells.', unit: '%', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
          { parameterCode: 'CBC-MCV', name: 'Mean Corpuscular Volume', abbreviation: 'MCV', description: 'Average size of red blood cells.', unit: 'fL', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
          { parameterCode: 'CBC-MCH', name: 'Mean Corpuscular Hemoglobin', abbreviation: 'MCH', description: 'Average hemoglobin amount per red blood cell.', unit: 'pg', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
          { parameterCode: 'CBC-MCHC', name: 'Mean Corpuscular Hemoglobin Concentration', abbreviation: 'MCHC', description: 'Average concentration of hemoglobin in red cells.', unit: 'g/dL', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
          { parameterCode: 'CBC-RDW', name: 'Red Cell Distribution Width', abbreviation: 'RDW-CV', description: 'Variation in red blood cell size.', unit: '%', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
          { parameterCode: 'CBC-WBC', name: 'Total Leukocyte Count', abbreviation: 'TLC / WBC', description: 'Total white blood cell count supporting immune evaluation.', unit: 'cells/µL', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
          { parameterCode: 'CBC-NEUT', name: 'Neutrophils', abbreviation: 'NEUT', description: 'Primary white blood cell responders to acute stress or bacterial challenge.', unit: '%', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
          { parameterCode: 'CBC-LYMPH', name: 'Lymphocytes', abbreviation: 'LYMPH', description: 'White blood cells involved in targeted viral and immune defense.', unit: '%', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
          { parameterCode: 'CBC-MONO', name: 'Monocytes', abbreviation: 'MONO', description: 'Immune cells assisting in tissue cleanup and chronic response.', unit: '%', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
          { parameterCode: 'CBC-EOS', name: 'Eosinophils', abbreviation: 'EOS', description: 'White blood cells associated with allergic and parasitic responses.', unit: '%', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
          { parameterCode: 'CBC-BASO', name: 'Basophils', abbreviation: 'BASO', description: 'Granulocytes participating in hypersensitivity pathways.', unit: '%', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
          { parameterCode: 'CBC-PLT', name: 'Platelet Count', abbreviation: 'PLT', description: 'Cell fragments essential for normal blood clotting.', unit: 'lakhs/µL', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
          { parameterCode: 'CBC-MPV', name: 'Mean Platelet Volume', abbreviation: 'MPV', description: 'Average size of circulating platelets.', unit: 'fL', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-021',
    shortName: 'Hb',
    aliases: ['Hemoglobin', 'Hb Test', 'Haemoglobin'],
    diseaseCategorySlug: 'blood-disorders-anemia',
    displayOrderInCategory: 2,
    testType: 'INDIVIDUAL',
    sampleType: 'EDTA Whole Blood',
    fastingRequired: false,
    preparation: 'No fasting required prior to sample collection.',
    shortDescription: 'Direct quantitative measurement of blood hemoglobin concentration to screen for anemia.',
    aboutTest:
      'Hemoglobin is the iron-rich protein in red blood cells responsible for carrying oxygen from the lungs to tissues. Measuring hemoglobin helps detect low oxygen-carrying capacity (anemia) or elevated red cell concentration.',
    clinicalPurpose: 'Ordered during anemia screening, antenatal care, pre-operative checks, or fatigue evaluation.',
    indications: ['Suspected anemia or pallor', 'Dizziness or shortness of breath on exertion', 'Antenatal and nutritional follow-up'],
    whatItMeasures: 'Quantifies circulating hemoglobin concentration in whole blood.',
    generalResultInformation:
      'Low values point toward reduced hemoglobin levels needing clinical evaluation for iron, B12, or chronic causes. High values can occur with dehydration or elevated red cell mass.',
    limitations: 'Does not identify RBC size or iron stores on its own; a CBC or ferritin test may be requested.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100011457/hemoglobin-hb-test',
    expectedTitleKeywords: ['hemoglobin', 'hb'],
    parameterGroups: [
      {
        groupId: 'hb-main',
        title: 'Hemoglobin (Hb)',
        sampleType: 'EDTA Whole Blood',
        parameters: [
          { parameterCode: 'HB-01', name: 'Hemoglobin Concentration', abbreviation: 'Hb', description: 'Total hemoglobin level in anticoagulated whole blood.', unit: 'g/dL', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-017',
    shortName: 'ESR',
    aliases: ['Erythrocyte Sedimentation Rate', 'ESR', 'Sed Rate'],
    diseaseCategorySlug: 'blood-disorders-anemia',
    displayOrderInCategory: 3,
    testType: 'INDIVIDUAL',
    sampleType: 'EDTA Whole Blood',
    fastingRequired: false,
    preparation: 'No special fasting is required.',
    shortDescription: 'Non-specific inflammatory marker measuring the settling rate of red blood cells in one hour.',
    aboutTest:
      'The Erythrocyte Sedimentation Rate (ESR) measures how quickly red blood cells settle at the bottom of a vertical tube over one hour. Inflammatory proteins cause red cells to clump and settle faster.',
    clinicalPurpose: 'Used alongside clinical history and tests like CRP to monitor inflammatory, infectious, or autoimmune activity.',
    indications: ['Prolonged unexplained fever', 'Joint stiffness or suspected inflammatory conditions', 'Monitoring inflammatory response'],
    whatItMeasures: 'Measures the rate of erythrocyte sedimentation in millimeters per hour (mm/hr).',
    generalResultInformation:
      'An elevated ESR indicates systemic inflammation but cannot localize a specific cause on its own. Age, anemia, and pregnancy can also influence ESR.',
    limitations: 'Non-specific marker; requires correlation with clinical findings and other diagnostic tests.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000099/esr-erythrocyte-sedimentation-rate',
    expectedTitleKeywords: ['esr', 'sedimentation'],
    parameterGroups: [
      {
        groupId: 'esr-main',
        title: 'Erythrocyte Sedimentation Rate (ESR)',
        sampleType: 'EDTA Whole Blood',
        parameters: [
          { parameterCode: 'ESR-01', name: 'Erythrocyte Sedimentation Rate (1st Hour)', abbreviation: 'ESR', description: 'Rate at which red blood cells settle over 60 minutes.', unit: 'mm/hr', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-020',
    shortName: 'Ferritin',
    aliases: ['Serum Ferritin', 'Ferritin', 'Iron Store Test'],
    diseaseCategorySlug: 'blood-disorders-anemia',
    displayOrderInCategory: 4,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'Inform your healthcare provider about high-dose biotin or iron supplements before testing.',
    shortDescription: 'Measures stored body iron through serum ferritin concentration.',
    aboutTest:
      'Ferritin is an intracellular protein that stores iron and releases it in a controlled manner. Serum ferritin closely reflects total body iron reserves.',
    clinicalPurpose: 'Helps detect early iron depletion before hemoglobin falls, and assists in evaluating iron overload or chronic anemia.',
    indications: ['Suspected iron deficiency with fatigue or hair fall', 'Monitoring iron therapy response', 'Evaluating abnormal hemoglobin or MCV'],
    whatItMeasures: 'Quantifies circulating ferritin protein in serum.',
    generalResultInformation:
      'Low ferritin indicates depleted iron stores. Elevated ferritin may reflect iron overload or an acute-phase inflammatory response.',
    limitations: 'Because ferritin rises during acute inflammation or liver injury, normal or high values do not rule out iron deficiency if inflammation is present.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000016/ferritin-blood-test',
    expectedTitleKeywords: ['ferritin'],
    parameterGroups: [
      {
        groupId: 'ferritin-main',
        title: 'Serum Ferritin',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'FERR-01', name: 'Serum Ferritin', abbreviation: 'Ferritin', description: 'Primary biomarker for stored iron reserves.', unit: 'ng/mL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-037',
    shortName: 'Iron Studies',
    aliases: ['Iron Studies', 'Iron Profile', 'Serum Iron TIBC', 'Anemia Iron Panel'],
    diseaseCategorySlug: 'blood-disorders-anemia',
    displayOrderInCategory: 5,
    testType: 'PANEL',
    sampleType: 'Serum',
    fastingRequired: true,
    fastingHours: 8,
    preparation: 'Morning sample collection after 8–10 hours of overnight fasting is typically recommended. Avoid iron supplements for 24 hours only if advised by your physician.',
    shortDescription: 'Comprehensive evaluation of circulating serum iron, iron-binding capacity (TIBC), and transferrin saturation.',
    aboutTest:
      'Iron Studies evaluate how much iron is circulating in the blood, how well iron binds to transferrin transport proteins, and the percentage of transferrin saturated with iron.',
    clinicalPurpose: 'Supports accurate differentiation between iron deficiency anemia and anemia of chronic disease or iron overload.',
    indications: ['Microcytic anemia seen on CBC', 'Chronic fatigue, weakness, or nutritional deficiency workup', 'Monitoring iron replacement therapy'],
    whatItMeasures: 'Measures Serum Iron, Total Iron Binding Capacity (TIBC), Unsaturated Iron Binding Capacity (UIBC), and Transferrin Saturation.',
    generalResultInformation:
      'Low serum iron with elevated TIBC and low transferrin saturation commonly accompanies iron deficiency, requiring clinical correlation.',
    limitations: 'Serum iron shows diurnal variation and recent meal/supplement effects, which is why morning fasting samples are preferred.',
    referenceUrl: 'https://agilusdiagnostics.com/package/new-delhi/100028686/iron-deficiency-anaemia-diagnosis-profile',
    expectedTitleKeywords: ['iron', 'anaemia', 'anemia'],
    manualReviewNote: 'Reference page represents an expanded Iron Deficiency Anaemia profile; verify exact offering markers with assigned Pathline partner laboratory.',
    parameterGroups: [
      {
        groupId: 'iron-main',
        title: 'Iron Studies Panel',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'IRON-01', name: 'Serum Iron', abbreviation: 'Fe', description: 'Amount of iron bound to transferrin circulating in blood.', unit: 'µg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'IRON-02', name: 'Total Iron Binding Capacity', abbreviation: 'TIBC', description: 'Maximum amount of iron serum proteins can bind.', unit: 'µg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'IRON-03', name: 'Unsaturated Iron Binding Capacity', abbreviation: 'UIBC', description: 'Reserve iron-binding capacity of transferrin.', unit: 'µg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'IRON-04', name: 'Transferrin Saturation', abbreviation: '% Sat', description: 'Calculated percentage of transferrin sites carrying iron.', unit: '%', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },

  // Category 2: Diabetes & Blood Sugar Disorders (4)
  {
    code: 'FR-T-002',
    shortName: 'HbA1c',
    aliases: ['HbA1c', 'Glycated Hemoglobin', 'A1C', '3 Month Sugar'],
    diseaseCategorySlug: 'diabetes-blood-sugar-disorders',
    displayOrderInCategory: 1,
    testType: 'INDIVIDUAL',
    sampleType: 'EDTA Whole Blood',
    fastingRequired: false,
    preparation: 'Fasting is NOT required; sample can be drawn at any time of day.',
    shortDescription: 'Measures average blood glucose control over the preceding 2 to 3 months.',
    aboutTest:
      'HbA1c reflects the percentage of hemoglobin molecules in red blood cells that have glucose bound to them. Because red blood cells circulate for roughly 90–120 days, HbA1c provides a stable 2–3 month average of glycemic levels.',
    clinicalPurpose: 'Widely used for diabetes screening, prediabetes risk review, and longitudinal monitoring of glycemic therapy.',
    indications: ['Routine diabetes or metabolic risk screening', 'Quarterly monitoring for individuals managing blood sugar', 'Evaluating weight changes or metabolic syndrome'],
    whatItMeasures: 'Quantifies glycated hemoglobin percentage (HbA1c) and may report Estimated Average Glucose (eAG).',
    generalResultInformation:
      'Higher HbA1c percentages correspond to higher average blood glucose levels over recent months. Certain hemoglobin variants or severe anemia can affect readings.',
    limitations: 'Conditions altering red blood cell turnover (recent blood loss, transfusion, hemolytic anemia) may reduce HbA1c reliability.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000206/hba1c-glycosylated-hemoglobin',
    expectedTitleKeywords: ['hba1c'],
    parameterGroups: [
      {
        groupId: 'hba1c-main',
        title: 'HbA1c (Glycated Hemoglobin)',
        sampleType: 'EDTA Whole Blood',
        parameters: [
          { parameterCode: 'HBA1C-01', name: 'HbA1c (Glycated Hemoglobin)', abbreviation: 'HbA1c', description: 'Percentage of hemoglobin bound with glucose over 2–3 months.', unit: '%', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
          { parameterCode: 'HBA1C-02', name: 'Estimated Average Glucose', abbreviation: 'eAG', description: 'Calculated average blood glucose equivalent derived from HbA1c.', unit: 'mg/dL', specimenType: 'EDTA Whole Blood', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-009',
    shortName: 'FBS / Glucose Fasting',
    aliases: ['Glucose Fasting', 'FBS', 'Fasting Blood Sugar', 'Fasting Glucose'],
    diseaseCategorySlug: 'diabetes-blood-sugar-disorders',
    displayOrderInCategory: 2,
    testType: 'INDIVIDUAL',
    sampleType: 'Fluoride Plasma',
    fastingRequired: true,
    fastingHours: 8,
    preparation: '8 to 10 hours of overnight fasting is required (plain drinking water is permitted).',
    shortDescription: 'Measures baseline blood sugar concentration after an overnight fast.',
    aboutTest:
      'Fasting Blood Glucose assesses baseline plasma glucose levels when recent food absorption is absent, supporting diabetes and prediabetes evaluation.',
    clinicalPurpose: 'Helps evaluate baseline insulin-glucose regulation and screen for impaired fasting glucose.',
    indications: ['Annual preventive health checkup', 'Increased thirst, frequent urination, or family history of diabetes', 'Monitoring blood sugar management'],
    whatItMeasures: 'Quantifies glucose concentration in sodium fluoride-preserved fasting plasma.',
    generalResultInformation:
      'Elevated fasting glucose levels warrant physician review and confirmatory testing such as repeat fasting glucose or HbA1c.',
    limitations: 'Reflects glucose only at the moment of collection and may be transiently affected by acute illness or stress.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000106/glucose',
    expectedTitleKeywords: ['glucose'],
    parameterGroups: [
      {
        groupId: 'fbs-main',
        title: 'Glucose Fasting (FBS)',
        sampleType: 'Fluoride Plasma',
        parameters: [
          { parameterCode: 'FBS-01', name: 'Fasting Blood Glucose', abbreviation: 'FBG / FBS', description: 'Plasma glucose concentration after 8–10 hours of fasting.', unit: 'mg/dL', specimenType: 'Fluoride Plasma', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-006',
    shortName: 'PPBS',
    aliases: ['PP', 'Post Prandial', 'PPBS', 'Post Meal Blood Sugar'],
    diseaseCategorySlug: 'diabetes-blood-sugar-disorders',
    displayOrderInCategory: 3,
    testType: 'INDIVIDUAL',
    sampleType: 'Fluoride Plasma',
    fastingRequired: false,
    preparation: 'Sample is drawn exactly 2 hours after starting your usual meal (or as instructed by your physician). Continue prescribed medicines only per medical advice.',
    shortDescription: 'Measures blood sugar response 2 hours after finishing a meal.',
    aboutTest:
      'Post-Prandial Blood Sugar (PPBS) evaluates how effectively your body clears glucose from the bloodstream after eating.',
    clinicalPurpose: 'Used alongside Fasting Glucose and HbA1c to evaluate post-meal glucose spikes and diabetes medication effectiveness.',
    indications: ['Monitoring post-meal glycemic response', 'Diabetes management follow-up', 'Evaluating borderline fasting sugar results'],
    whatItMeasures: 'Measures plasma glucose concentration 2 hours post-meal.',
    generalResultInformation:
      'Higher than expected post-prandial values suggest delayed glucose clearance after carbohydrate intake and should be discussed with your clinician.',
    limitations: 'Timing and meal composition must follow collection instructions to ensure reliable comparison.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000003/ppbs-postprandial-blood-sugar',
    expectedTitleKeywords: ['ppbs', 'postprandial', 'post prandial', 'blood sugar'],
    manualReviewNote: 'Reference URL ID 100000003 resolved to Serum Prolactin instead of PPBS; flagged for manual URL correction and clinical review.',
    parameterGroups: [
      {
        groupId: 'ppbs-main',
        title: 'Post Prandial Blood Sugar (PPBS)',
        sampleType: 'Fluoride Plasma',
        parameters: [
          { parameterCode: 'PPBS-01', name: 'Post Prandial Blood Glucose', abbreviation: 'PPBS', description: 'Plasma glucose level measured 2 hours after a meal.', unit: 'mg/dL', specimenType: 'Fluoride Plasma', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-022',
    shortName: 'RBS / Glucose Random',
    aliases: ['Glucose Random', 'RBS', 'Random Blood Sugar'],
    diseaseCategorySlug: 'diabetes-blood-sugar-disorders',
    displayOrderInCategory: 4,
    testType: 'INDIVIDUAL',
    sampleType: 'Fluoride Plasma',
    fastingRequired: false,
    preparation: 'No fasting required; blood sample can be collected at any time of day.',
    shortDescription: 'Measures blood glucose concentration at any unscheduled time regardless of recent meals.',
    aboutTest:
      'Random Blood Sugar (RBS) provides an immediate snapshot of circulating blood glucose at any point during the day without requiring overnight fasting.',
    clinicalPurpose: 'Helpful during urgent clinical assessment of dizziness, acute fatigue, or symptomatic hyperglycemia/hypoglycemia.',
    indications: ['Sudden weakness, sweating, or excessive thirst', 'Quick glycemic check when fasting is impractical', 'Emergency or pre-procedure assessment'],
    whatItMeasures: 'Quantifies plasma glucose regardless of last meal timing.',
    generalResultInformation:
      'Markedly elevated random blood sugar alongside classic symptoms requires clinical review, commonly followed by Fasting Glucose or HbA1c.',
    limitations: 'Single random readings vary with recent food intake and stress.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000234/rbs-random-blood-sugar',
    expectedTitleKeywords: ['rbs', 'random blood sugar'],
    parameterGroups: [
      {
        groupId: 'rbs-main',
        title: 'Glucose Random (RBS)',
        sampleType: 'Fluoride Plasma',
        parameters: [
          { parameterCode: 'RBS-01', name: 'Random Blood Glucose', abbreviation: 'RBS', description: 'Unfasted plasma glucose level at time of collection.', unit: 'mg/dL', specimenType: 'Fluoride Plasma', referenceRangeNote: noteVar },
        ],
      },
    ],
  },

  // Category 3: Thyroid Disorders (3)
  {
    code: 'FR-T-003',
    shortName: 'TFT (T3, T4, TSH)',
    aliases: ['TFT', 'Thyroid Function Test', 'Thyroid Profile Total', 'T3 T4 TSH'],
    diseaseCategorySlug: 'thyroid-disorders',
    displayOrderInCategory: 1,
    testType: 'PANEL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'Fasting is not mandatory. If taking thyroid medication or high-dose biotin, consult your doctor on sample timing.',
    shortDescription: 'Evaluates Total T3, Total T4, and TSH levels to assess overall thyroid gland activity.',
    aboutTest:
      'The Thyroid Function Test (TFT) measures thyroid-stimulating hormone (TSH) released by the pituitary gland alongside total triiodothyronine (T3) and total thyroxine (T4) hormones produced by the thyroid.',
    clinicalPurpose: 'Supports screening and monitoring of underactive thyroid (hypothyroidism) or overactive thyroid (hyperthyroidism) patterns.',
    indications: ['Unexplained weight changes, fatigue, or temperature sensitivity', 'Irregular menstrual cycles or hair thinning', 'Monitoring thyroid hormone replacement'],
    whatItMeasures: 'Measures Total Triiodothyronine (T3), Total Thyroxine (T4), and Thyroid Stimulating Hormone (TSH).',
    generalResultInformation:
      'Elevated TSH with low T4 commonly points toward hypothyroidism, whereas suppressed TSH with high T3/T4 points toward hyperthyroidism. Interpretation must account for pregnancy and medications.',
    limitations: 'Total T3 and T4 levels can be affected by changes in binding proteins; Free T3/Free T4 testing may be preferred in pregnancy or estrogen therapy.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100003647/thyroid-profile-total-t3-t4-tsh',
    expectedTitleKeywords: ['thyroid', 't3', 't4', 'tsh'],
    parameterGroups: [
      {
        groupId: 'tft-main',
        title: 'Thyroid Function Test (Total)',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'TFT-T3', name: 'Total Triiodothyronine', abbreviation: 'Total T3', description: 'Total circulating triiodothyronine hormone.', unit: 'ng/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'TFT-T4', name: 'Total Thyroxine', abbreviation: 'Total T4', description: 'Primary total thyroxine hormone secreted by the thyroid gland.', unit: 'µg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'TFT-TSH', name: 'Thyroid Stimulating Hormone', abbreviation: 'TSH', description: 'Pituitary hormone regulating thyroid hormone synthesis.', unit: 'µIU/mL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-011',
    shortName: 'TSH',
    aliases: ['TSH', 'Thyroid Stimulating Hormone', 'Ultrasensitive TSH'],
    diseaseCategorySlug: 'thyroid-disorders',
    displayOrderInCategory: 2,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'No fasting required. Consistent morning sampling is helpful for serial monitoring.',
    shortDescription: 'Primary first-line screening assay measuring Thyroid Stimulating Hormone.',
    aboutTest:
      'TSH is produced by the pituitary gland to regulate how much T3 and T4 the thyroid releases. Ultrasensitive TSH assays detect subtle shifts in thyroid feedback.',
    clinicalPurpose: 'Used as an initial thyroid screen and routine follow-up marker for patients on stable thyroid dosing.',
    indications: ['Initial screening for thyroid dysfunction', 'Routine thyroid dose follow-up', 'Pre-conception or antenatal screening'],
    whatItMeasures: 'Quantifies ultrasensitive TSH concentration in serum.',
    generalResultInformation:
      'Abnormal TSH results are typically evaluated alongside Free T4 or Total T4 to distinguish subclinical from overt thyroid dysfunction.',
    limitations: 'Pituitary conditions or severe non-thyroidal illness can affect TSH independently of thyroid health.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000215/tsh-ultrasensitive-test',
    expectedTitleKeywords: ['tsh'],
    parameterGroups: [
      {
        groupId: 'tsh-main',
        title: 'Thyroid Stimulating Hormone (TSH)',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'TSH-01', name: 'Thyroid Stimulating Hormone (Ultrasensitive)', abbreviation: 'TSH', description: 'Pituitary hormone controlling thyroid hormone output.', unit: 'µIU/mL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-023',
    shortName: 'Thyroid Profile Free',
    aliases: ['Thyroid Profile Free', 'Free Thyroid Panel', 'FT3 FT4 TSH'],
    diseaseCategorySlug: 'thyroid-disorders',
    displayOrderInCategory: 3,
    testType: 'PANEL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'No special fasting is required. Disclose biotin supplements or thyroid medications to your clinician.',
    shortDescription: 'Measures unbound biologically active Free T3, Free T4, and TSH hormones.',
    aboutTest:
      'Unlike total thyroid assays, Free T3 and Free T4 measure the unbound fraction of thyroid hormones available directly to body tissues, unaffected by protein binding shifts.',
    clinicalPurpose: 'Preferred during pregnancy, protein abnormalities, or fine evaluation of complex thyroid results.',
    indications: ['Pregnancy thyroid evaluation', 'Discrepant Total T3/T4 and TSH findings', 'Detailed hyper/hypothyroidism management'],
    whatItMeasures: 'Measures Free Triiodothyronine (FT3), Free Thyroxine (FT4), and TSH.',
    generalResultInformation:
      'Free hormone levels paired with TSH provide clearer insight into active thyroid hormone availability across altered binding-protein states.',
    limitations: 'High-dose biotin supplementation can interfere with some immunoassays.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000219/free-thyroid-panel-ft3-ft4-tsh',
    expectedTitleKeywords: ['free thyroid', 'ft3', 'ft4'],
    parameterGroups: [
      {
        groupId: 'ftft-main',
        title: 'Free Thyroid Profile (FT3, FT4, TSH)',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'FT-FT3', name: 'Free Triiodothyronine', abbreviation: 'FT3', description: 'Unbound active triiodothyronine hormone.', unit: 'pg/mL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'FT-FT4', name: 'Free Thyroxine', abbreviation: 'FT4', description: 'Unbound active thyroxine hormone.', unit: 'ng/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'FT-TSH', name: 'Thyroid Stimulating Hormone', abbreviation: 'TSH', description: 'Pituitary regulator of thyroid function.', unit: 'µIU/mL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },

  // Category 4: Liver Diseases (2)
  {
    code: 'FR-T-005',
    shortName: 'LFT',
    aliases: ['LFT', 'Liver Function Test', 'Hepatic Panel'],
    diseaseCategorySlug: 'liver-diseases',
    displayOrderInCategory: 1,
    testType: 'PANEL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'Overnight fasting may occasionally be advised if paired with lipid or glucose tests; avoid alcohol 24–48 hours prior unless directed otherwise.',
    shortDescription: 'Multi-enzyme and protein profile evaluating liver health, bile flow, and protein synthesis.',
    aboutTest:
      'A Liver Function Test (LFT) measures liver enzymes, bilirubin fractions, and blood proteins manufactured by the liver to screen for hepatic stress or biliary obstruction.',
    clinicalPurpose: 'Used to investigate jaundice, monitor long-term medications, evaluate fatty liver risk, or review alcohol/viral liver impact.',
    indications: ['Yellowing of eyes/skin, nausea, or right upper abdominal discomfort', 'Monitoring statins or chronic therapies', 'Preventive metabolic health check'],
    whatItMeasures: 'Measures Total/Direct/Indirect Bilirubin, SGOT (AST), SGPT (ALT), Alkaline Phosphatase (ALP), Total Protein, Albumin, and Globulin.',
    generalResultInformation:
      'Elevated transaminases (SGOT/SGPT) can indicate liver cell irritation, while bilirubin/ALP elevations help evaluate bile drainage.',
    limitations: 'Mild enzyme elevations can occur from non-liver causes such as vigorous exercise or muscle injury.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000014/lft-liver-function-test',
    expectedTitleKeywords: ['lft', 'liver function'],
    parameterGroups: [
      {
        groupId: 'lft-main',
        title: 'Liver Function Test (LFT)',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'LFT-TBIL', name: 'Bilirubin Total', abbreviation: 'TBIL', description: 'Total heme breakdown pigment processed by the liver.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LFT-DBIL', name: 'Bilirubin Direct (Conjugated)', abbreviation: 'DBIL', description: 'Water-soluble bilirubin conjugated by liver cells.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LFT-IBIL', name: 'Bilirubin Indirect', abbreviation: 'IBIL', description: 'Unconjugated bilirubin fraction.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LFT-SGOT', name: 'SGOT (AST)', abbreviation: 'AST', description: 'Aspartate aminotransferase enzyme found in liver and muscle.', unit: 'U/L', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LFT-SGPT', name: 'SGPT (ALT)', abbreviation: 'ALT', description: 'Alanine aminotransferase enzyme concentrated primarily in liver tissue.', unit: 'U/L', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LFT-ALP', name: 'Alkaline Phosphatase', abbreviation: 'ALP', description: 'Enzyme reflecting biliary tract and bone turnover activity.', unit: 'U/L', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LFT-GGT', name: 'Gamma Glutamyl Transferase', abbreviation: 'GGT', description: 'Biliary enzyme supporting interpretation of ALP elevations.', unit: 'U/L', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LFT-TP', name: 'Total Protein', abbreviation: 'TP', description: 'Combined albumin and globulin circulating proteins.', unit: 'g/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LFT-ALB', name: 'Serum Albumin', abbreviation: 'ALB', description: 'Major transport protein synthesized exclusively by the liver.', unit: 'g/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LFT-GLOB', name: 'Globulin & A/G Ratio', abbreviation: 'GLOB', description: 'Immune/transport protein fraction and albumin-to-globulin balance.', unit: 'g/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-027',
    shortName: 'SGPT (ALT)',
    aliases: ['SGPT', 'ALT', 'Alanine Aminotransferase'],
    diseaseCategorySlug: 'liver-diseases',
    displayOrderInCategory: 2,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'No special fasting is required; avoid strenuous exercise and alcohol for 24 hours prior if possible.',
    shortDescription: 'Targeted liver enzyme test measuring Alanine Aminotransferase (ALT / SGPT).',
    aboutTest:
      'SGPT (Alanine Aminotransferase) is predominantly concentrated inside liver cells. When liver cells experience irritation or injury, ALT enters the bloodstream.',
    clinicalPurpose: 'Focused follow-up test to screen for fatty liver irritation, viral hepatitis activity, or medication-related liver changes.',
    indications: ['Monitoring known fatty liver or hepatitis', 'Follow-up after abnormal LFT results', 'Pre-treatment baseline check for hepatotoxic therapies'],
    whatItMeasures: 'Quantifies serum Alanine Aminotransferase (ALT / SGPT) activity.',
    generalResultInformation:
      'Normal SGPT suggests minimal acute hepatocellular leakage, while elevated levels indicate liver cell stress requiring medical correlation.',
    limitations: 'Does not assess bile flow or synthetic liver function on its own.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000046/alanine-aminotransferase-alt-sgpt',
    expectedTitleKeywords: ['sgpt', 'alt'],
    parameterGroups: [
      {
        groupId: 'sgpt-main',
        title: 'SGPT (ALT)',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'SGPT-01', name: 'Alanine Aminotransferase (SGPT / ALT)', abbreviation: 'SGPT / ALT', description: 'Primary hepatocellular enzyme marker.', unit: 'U/L', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },

  // Category 5: Kidney & Renal Disorders (3)
  {
    code: 'FR-T-007',
    shortName: 'KFT',
    aliases: ['KFT', 'Kidney Function Test', 'RFT', 'Renal Profile'],
    diseaseCategorySlug: 'kidney-renal-disorders',
    displayOrderInCategory: 1,
    testType: 'PANEL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'Stay normally hydrated before testing; no strict fasting is required unless ordered alongside metabolic tests.',
    shortDescription: 'Renal panel assessing waste filtration, nitrogen balance, uric acid, and electrolytes.',
    aboutTest:
      'A Kidney Function Test (KFT / RFT) evaluates key metabolic waste products and serum electrolytes regulated by the kidneys to assess overall renal filtration and fluid balance.',
    clinicalPurpose: 'Helps detect early kidney strain in diabetes, hypertension, recurrent urinary issues, or long-term painkiller use.',
    indications: ['Hypertension or diabetes follow-up', 'Swelling around eyes/ankles or changes in urination', 'Medication safety review'],
    whatItMeasures: 'Measures Urea/BUN, Creatinine, Uric Acid, Calcium, and major electrolytes (Sodium, Potassium, Chloride).',
    generalResultInformation:
      'Elevated creatinine or urea suggests reduced renal filtration or dehydration and warrants clinical interpretation alongside eGFR and urinalysis.',
    limitations: 'Single measurements can fluctuate with hydration status and high protein intake.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100001112/kft-kidney-function-test',
    expectedTitleKeywords: ['kft', 'kidney function'],
    parameterGroups: [
      {
        groupId: 'kft-main',
        title: 'Kidney Function Test (KFT)',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'KFT-UREA', name: 'Blood Urea', abbreviation: 'Urea', description: 'Nitrogenous waste formed from protein metabolism and cleared by kidneys.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'KFT-BUN', name: 'Blood Urea Nitrogen', abbreviation: 'BUN', description: 'Nitrogen fraction of circulating urea.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'KFT-CREAT', name: 'Serum Creatinine', abbreviation: 'Creatinine', description: 'Muscle metabolism byproduct reflecting glomerular filtration.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'KFT-URIC', name: 'Uric Acid', abbreviation: 'Uric Acid', description: 'Purine breakdown end product cleared primarily through kidneys.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'KFT-NA', name: 'Sodium', abbreviation: 'Na+', description: 'Principal extracellular electrolyte maintaining fluid balance.', unit: 'mmol/L', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'KFT-K', name: 'Potassium', abbreviation: 'K+', description: 'Critical electrolyte supporting cardiac and neuromuscular stability.', unit: 'mmol/L', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'KFT-CL', name: 'Chloride', abbreviation: 'Cl-', description: 'Electrolyte balancing acid-base and hydration state.', unit: 'mmol/L', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'KFT-CA', name: 'Calcium', abbreviation: 'Ca', description: 'Essential mineral for bone integrity and neuromuscular signaling.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-015',
    shortName: 'Creatinine',
    aliases: ['Creatinine', 'Serum Creatinine', 'eGFR'],
    diseaseCategorySlug: 'kidney-renal-disorders',
    displayOrderInCategory: 2,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'Avoid heavy exercise and very high meat meals immediately before sample collection.',
    shortDescription: 'Primary marker used to monitor kidney filtration rate and renal clearance.',
    aboutTest:
      'Creatinine is generated at a relatively steady rate by normal muscle activity and filtered out of the blood by the kidneys.',
    clinicalPurpose: 'Widely ordered before contrast imaging scans, during hypertension/diabetes monitoring, and for renal function checks.',
    indications: ['Pre-CT/MRI contrast clearance check', 'Diabetes or blood pressure renal monitoring', 'Suspected kidney impairment'],
    whatItMeasures: 'Quantifies Serum Creatinine concentration (with derived eGFR where applicable).',
    generalResultInformation:
      'Increased creatinine levels can reflect decreased kidney filtration, dehydration, or high muscle mass and should be interpreted using eGFR and clinical context.',
    limitations: 'Serum creatinine may remain normal until significant kidney reserve changes occur; muscle mass strongly influences baseline values.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000041/creatinine',
    expectedTitleKeywords: ['creatinine'],
    parameterGroups: [
      {
        groupId: 'creat-main',
        title: 'Serum Creatinine',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'CREAT-01', name: 'Serum Creatinine', abbreviation: 'Creatinine', description: 'Key indicator of glomerular filtration rate.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-019',
    shortName: 'Uric Acid',
    aliases: ['Uric Acid', 'Serum Uric Acid', 'Gout Test'],
    diseaseCategorySlug: 'kidney-renal-disorders',
    displayOrderInCategory: 3,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'No strict fasting required unless advised; avoid alcohol and purine-heavy meals beforehand for consistent baseline.',
    shortDescription: 'Measures circulating uric acid linked to joint pain, gout risk, and kidney stones.',
    aboutTest:
      'Uric acid is formed when the body breaks down purines found in cells and certain foods. Most uric acid dissolves in blood and passes through the kidneys into urine.',
    clinicalPurpose: 'Used to investigate painful swollen joints (such as big toe or ankle) and evaluate recurrent uric acid kidney stones.',
    indications: ['Suspected gouty joint pain', 'History of kidney stones', 'Monitoring uric acid-lowering therapy'],
    whatItMeasures: 'Quantifies serum uric acid concentration.',
    generalResultInformation:
      'Elevated uric acid (hyperuricemia) increases crystal deposition risk in joints or kidneys, though not every person with high levels develops gout.',
    limitations: 'Levels can vary during acute gout flares and with dehydration or diuretic use.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000050/uric-acid',
    expectedTitleKeywords: ['uric acid'],
    parameterGroups: [
      {
        groupId: 'uric-main',
        title: 'Serum Uric Acid',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'URIC-01', name: 'Serum Uric Acid', abbreviation: 'Uric Acid', description: 'End product of purine nucleotide metabolism.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },

  // Category 6: Combined Liver & Kidney Assessment (1)
  {
    code: 'FR-T-010',
    shortName: 'LFT & KFT',
    aliases: ['LFT & KFT', 'LFT KFT', 'Liver and Kidney Profile'],
    diseaseCategorySlug: 'combined-liver-kidney-assessment',
    displayOrderInCategory: 1,
    testType: 'COMBINED_PANEL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'Stay hydrated. Avoid alcohol for 24 hours prior to testing.',
    shortDescription: 'Combined assessment evaluating both hepatic function (LFT) and renal filtration (KFT) markers.',
    aboutTest:
      'The Combined Liver & Kidney Profile brings together essential liver enzymes, bilirubin, protein status, urea, creatinine, uric acid, and electrolytes in one streamlined blood draw.',
    clinicalPurpose: 'Ideal for preventive health evaluations, pre-operative screening, and monitoring long-term systemic medications affecting both liver and kidneys.',
    indications: ['Baseline wellness check for liver & kidney health', 'Chronic medication monitoring', 'General fatigue or metabolic screening'],
    whatItMeasures: 'Combines the full Liver Function Test (LFT) and Kidney Function Test (KFT) analyte groups.',
    generalResultInformation:
      'Provides side-by-side biochemical visibility of hepatic clearance and renal filtration so clinicians can review organ interplay comprehensively.',
    limitations: 'Biochemical panels reflect organ stress and should be reviewed with physical examination and imaging if abnormalities appear.',
    referenceUrl: 'https://agilusdiagnostics.com/package/new-delhi/100008611/liver-and-kidney-profile-lft-and-kft',
    expectedTitleKeywords: ['lft', 'kft'],
    parameterGroups: [
      {
        groupId: 'lftkft-lft',
        title: 'Liver Function Test (LFT)',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'LK-TBIL', name: 'Bilirubin Total', abbreviation: 'TBIL', description: 'Total bilirubin pigment.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LK-DBIL', name: 'Bilirubin Direct', abbreviation: 'DBIL', description: 'Conjugated bilirubin.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LK-SGOT', name: 'SGOT (AST)', abbreviation: 'AST', description: 'Aspartate aminotransferase.', unit: 'U/L', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LK-SGPT', name: 'SGPT (ALT)', abbreviation: 'ALT', description: 'Alanine aminotransferase.', unit: 'U/L', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LK-ALP', name: 'Alkaline Phosphatase', abbreviation: 'ALP', description: 'Biliary/hepatic phosphatase.', unit: 'U/L', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LK-TP', name: 'Total Protein & Albumin', abbreviation: 'TP / ALB', description: 'Hepatic protein synthesis markers.', unit: 'g/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
      {
        groupId: 'lftkft-kft',
        title: 'Kidney Function Test (KFT)',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'LK-UREA', name: 'Blood Urea', abbreviation: 'Urea', description: 'Nitrogenous waste marker.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LK-CREAT', name: 'Serum Creatinine', abbreviation: 'Creatinine', description: 'Glomerular filtration indicator.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LK-URIC', name: 'Uric Acid', abbreviation: 'Uric Acid', description: 'Purine metabolite cleared by kidneys.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LK-NA', name: 'Sodium', abbreviation: 'Na+', description: 'Serum sodium electrolyte.', unit: 'mmol/L', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LK-K', name: 'Potassium', abbreviation: 'K+', description: 'Serum potassium electrolyte.', unit: 'mmol/L', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LK-CL', name: 'Chloride', abbreviation: 'Cl-', description: 'Serum chloride electrolyte.', unit: 'mmol/L', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },

  // Category 7: Cholesterol & Cardiovascular Risk Disorders (3)
  {
    code: 'FR-T-008',
    shortName: 'Lipid Profile',
    aliases: ['Lipid Profile', 'Cholesterol Panel', 'Heart Lipid Test'],
    diseaseCategorySlug: 'cholesterol-cardiovascular-risk-disorders',
    displayOrderInCategory: 1,
    testType: 'PANEL',
    sampleType: 'Serum',
    fastingRequired: true,
    fastingHours: 10,
    preparation: '9–12 hours overnight fasting is generally preferred for accurate triglycerides and calculated LDL; plain water is permitted.',
    shortDescription: 'Measures Total Cholesterol, HDL, LDL, VLDL, and Triglycerides to assess cardiovascular risk.',
    aboutTest:
      'A Lipid Profile measures circulating fats and cholesterol-carrying lipoproteins to help assess cardiovascular and metabolic risk alongside blood pressure, age, and lifestyle factors.',
    clinicalPurpose: 'Recommended during adult preventive screenings, obesity/diabetes care, hypertension evaluation, and cholesterol-lowering therapy monitoring.',
    indications: ['Routine heart risk check', 'Family history of early heart disease', 'Diabetes or hypertension follow-up'],
    whatItMeasures: 'Measures Total Cholesterol, Triglycerides, HDL Cholesterol, LDL Cholesterol, VLDL Cholesterol, and Total/HDL ratio.',
    generalResultInformation:
      'Higher LDL and triglycerides or lower HDL can contribute to long-term arterial plaque risk. Clinicians review lipid numbers together with overall cardiovascular risk.',
    limitations: 'Recent high-fat meals or alcohol can transiently elevate triglyceride levels if fasting instructions are not followed.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100005181/lipid-profile-test',
    expectedTitleKeywords: ['lipid profile'],
    parameterGroups: [
      {
        groupId: 'lipid-main',
        title: 'Lipid Profile',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'LIP-TC', name: 'Total Cholesterol', abbreviation: 'TC', description: 'Combined circulating cholesterol fractions.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LIP-TG', name: 'Triglycerides', abbreviation: 'TG', description: 'Blood fat fraction influenced by diet and metabolic health.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LIP-HDL', name: 'HDL Cholesterol', abbreviation: 'HDL-C', description: 'High-density lipoprotein supporting reverse cholesterol transport.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LIP-LDL', name: 'LDL Cholesterol', abbreviation: 'LDL-C', description: 'Low-density lipoprotein associated with arterial cholesterol deposition.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LIP-VLDL', name: 'VLDL Cholesterol', abbreviation: 'VLDL-C', description: 'Triglyceride-rich very-low-density lipoprotein fraction.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LIP-NONHDL', name: 'Non-HDL Cholesterol', abbreviation: 'Non-HDL', description: 'All atherogenic cholesterol fractions combined.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LIP-RATIO', name: 'Total Cholesterol / HDL Ratio', abbreviation: 'TC/HDL', description: 'Risk ratio comparing total cholesterol to protective HDL.', unit: 'Ratio', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-029',
    shortName: 'Lipid Profile Extended',
    aliases: ['Lipid Profile Extended', 'Extended Lipid Profile', 'ApoA1 ApoB Lp(a)'],
    diseaseCategorySlug: 'cholesterol-cardiovascular-risk-disorders',
    displayOrderInCategory: 2,
    testType: 'PANEL',
    sampleType: 'Serum',
    fastingRequired: true,
    fastingHours: 10,
    preparation: '9–12 hours overnight fasting with plain water only is recommended.',
    shortDescription: 'Advanced cardiovascular lipid panel combining standard lipid fractions with ApoA1, ApoB, and Lipoprotein(a).',
    aboutTest:
      'An Extended Lipid Profile goes beyond standard cholesterol fractions to quantify apolipoprotein particles (ApoA1, ApoB) and Lipoprotein(a), offering deeper insight into inherited or residual cardiovascular risk.',
    clinicalPurpose: 'Helpful when there is a strong family history of early cardiovascular events despite borderline routine cholesterol.',
    indications: ['Premature cardiovascular family history', 'Refining cardiovascular risk stratification', 'Evaluating metabolic syndrome'],
    whatItMeasures: 'Includes standard Lipid Profile fractions alongside Apolipoprotein A1, Apolipoprotein B, ApoB/ApoA1 ratio, and Lipoprotein(a).',
    generalResultInformation:
      'ApoB reflects the total count of atherogenic particles, while Lp(a) highlights genetically determined cardiovascular risk that clinicians factor into prevention plans.',
    limitations: 'Apolipoprotein availability varies slightly by laboratory analyzer; verify exact sub-markers with your chosen partner laboratory.',
    referenceUrl: 'https://agilusdiagnostics.com/package/new-delhi/100018803/extended-lipid-profile-2',
    expectedTitleKeywords: ['extended lipid'],
    parameterGroups: [
      {
        groupId: 'lipext-std',
        title: 'Core Lipid Profile Fractions',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'LEX-TC', name: 'Total Cholesterol', abbreviation: 'TC', description: 'Total serum cholesterol.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LEX-TG', name: 'Triglycerides', abbreviation: 'TG', description: 'Serum triglycerides.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LEX-HDL', name: 'HDL Cholesterol', abbreviation: 'HDL-C', description: 'Protective lipoprotein cholesterol.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LEX-LDL', name: 'LDL Cholesterol', abbreviation: 'LDL-C', description: 'Low-density lipoprotein cholesterol.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LEX-VLDL', name: 'VLDL Cholesterol', abbreviation: 'VLDL-C', description: 'Very-low-density lipoprotein cholesterol.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
      {
        groupId: 'lipext-adv',
        title: 'Advanced Apolipoprotein & Lp(a) Markers',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'LEX-APOA1', name: 'Apolipoprotein A1', abbreviation: 'Apo A1', description: 'Primary structural protein of HDL particles.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LEX-APOB', name: 'Apolipoprotein B', abbreviation: 'Apo B', description: 'Primary structural protein of atherogenic LDL/VLDL particles.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'LEX-LPA', name: 'Lipoprotein (a)', abbreviation: 'Lp(a)', description: 'Genetically influenced lipoprotein particle associated with cardiovascular risk.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-030',
    shortName: 'Total Cholesterol',
    aliases: ['Total Cholesterol', 'Cholestrol Total', 'Serum Cholesterol'],
    diseaseCategorySlug: 'cholesterol-cardiovascular-risk-disorders',
    displayOrderInCategory: 3,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'No strict fasting required for Total Cholesterol alone, though fasting helps if paired with full lipids.',
    shortDescription: 'Single-marker blood cholesterol screening test.',
    aboutTest:
      'Total Cholesterol measures the aggregate sum of cholesterol carried across HDL, LDL, and other lipoprotein particles in the bloodstream.',
    clinicalPurpose: 'Used for basic screening or interim monitoring when full lipoprotein subfractionation is not required.',
    indications: ['Basic preventive health check', 'Follow-up cholesterol review'],
    whatItMeasures: 'Quantifies Total Serum Cholesterol concentration.',
    generalResultInformation:
      'Elevated total cholesterol generally triggers a full Lipid Profile to clarify whether elevation stems from LDL, triglycerides, or high HDL.',
    limitations: 'Does not separate protective HDL from atherogenic LDL cholesterol.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100005108/cholesterol-test',
    expectedTitleKeywords: ['cholesterol'],
    parameterGroups: [
      {
        groupId: 'chol-main',
        title: 'Total Cholesterol',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'CHOL-01', name: 'Serum Total Cholesterol', abbreviation: 'Total Cholesterol', description: 'Total circulating serum cholesterol.', unit: 'mg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },

  // Category 8: Urinary Tract & Kidney Infections (2)
  {
    code: 'FR-T-004',
    shortName: 'Urine Exam (Routine)',
    aliases: ['Urine Exam', 'Urine Routine', 'Urinalysis', 'Urine R/E'],
    diseaseCategorySlug: 'urinary-tract-kidney-infections',
    displayOrderInCategory: 1,
    testType: 'PANEL',
    sampleType: 'Midstream Clean-Catch Urine',
    fastingRequired: false,
    preparation: 'Collect a clean-catch midstream urine sample in a sterile screw-capped container provided by Pathline. Avoid contamination during menstruation if possible.',
    shortDescription: 'Physical, chemical, and microscopic urinalysis to evaluate urinary infections, glucose, and kidney health.',
    aboutTest:
      'Routine Urine Examination analyzes urine appearance, chemical markers (glucose, protein, ketones, leukocyte esterase, nitrites), and microscopic sediment (pus cells, red blood cells, casts, crystals).',
    clinicalPurpose: 'Common first step for urinary symptoms, kidney screening, and diabetes urine checks.',
    indications: ['Burning sensation or frequency during urination', 'Cloudy or foul-smelling urine', 'Kidney or metabolic health follow-up'],
    whatItMeasures: 'Assesses physical characteristics, biochemical dipstick markers, and microscopic cellular elements in urine.',
    generalResultInformation:
      'Presence of pus cells, nitrites, or bacteria supports further urinary tract infection workup, while urine protein warrants renal review.',
    limitations: 'Identifies inflammation or probable infection signs, but cannot identify specific bacteria or antibiotic susceptibility like Urine Culture.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000207/routine-urine-examination-urinalysis',
    expectedTitleKeywords: ['urine routine', 'urinalysis'],
    parameterGroups: [
      {
        groupId: 'urine-main',
        title: 'Routine Urine Examination (Physical, Chemical & Microscopy)',
        sampleType: 'Midstream Clean-Catch Urine',
        parameters: [
          { parameterCode: 'UR-COL', name: 'Color & Appearance', description: 'Visual clarity and coloration of the urine specimen.', specimenType: 'Urine', referenceRangeNote: noteVar },
          { parameterCode: 'UR-PH', name: 'Specific Gravity & pH', description: 'Concentration and acid-base balance of urine.', specimenType: 'Urine', referenceRangeNote: noteVar },
          { parameterCode: 'UR-PROT', name: 'Urine Protein & Glucose', description: 'Chemical screening for proteinuria or glycosuria.', specimenType: 'Urine', referenceRangeNote: noteVar },
          { parameterCode: 'UR-NIT', name: 'Leukocyte Esterase & Nitrites', description: 'Biochemical indicators of urinary white cells and bacteria.', specimenType: 'Urine', referenceRangeNote: noteVar },
          { parameterCode: 'UR-PUS', name: 'Pus Cells (WBC Microscopy)', description: 'Microscopic white blood cell count per high-power field.', unit: '/HPF', specimenType: 'Urine', referenceRangeNote: noteVar },
          { parameterCode: 'UR-RBC', name: 'Red Blood Cells & Casts', description: 'Microscopic screening for hematuria, casts, or crystals.', unit: '/HPF', specimenType: 'Urine', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-012',
    shortName: 'Urine Culture',
    aliases: ['Urine Culture', 'Urine C/S', 'Urine Culture & Sensitivity'],
    diseaseCategorySlug: 'urinary-tract-kidney-infections',
    displayOrderInCategory: 2,
    testType: 'PANEL',
    sampleType: 'Sterile Midstream Urine',
    fastingRequired: false,
    preparation: 'Clean-catch midstream urine collected in a sterile container before starting antibiotics (unless your clinician advises otherwise). Deliver promptly to lab.',
    shortDescription: 'Microbiological culture identifying urinary bacteria/yeast and targeted antibiotic sensitivity.',
    aboutTest:
      'Urine Culture incubates a sterile urine sample on specialized nutrient media to detect pathogenic organisms, estimate colony count, and determine antimicrobial sensitivity.',
    clinicalPurpose: 'Guides targeted antibiotic therapy for confirmed or recurrent urinary tract infections.',
    indications: ['Persistent urinary burning or fever', 'Recurrent UTIs or pregnancy UTI screening', 'Positive pus cells/nitrites on routine urine exam'],
    whatItMeasures: 'Evaluates microbial growth, organism identification, colony count (CFU/mL), and antimicrobial susceptibility profile.',
    generalResultInformation:
      'Significant bacterial growth triggers susceptibility testing so clinicians can select effective targeted therapy.',
    limitations: 'Prior antibiotic usage or improper container contamination can cause false-negative or mixed-flora results.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100001339/urine-c-s-urine-culture-test',
    expectedTitleKeywords: ['urine culture'],
    parameterGroups: [
      {
        groupId: 'ucult-main',
        title: 'Urine Culture & Sensitivity',
        sampleType: 'Sterile Midstream Urine',
        parameters: [
          { parameterCode: 'UC-ORG', name: 'Organism Isolated & Colony Count', description: 'Identification of pathogen and significant bacterial count.', unit: 'CFU/mL', specimenType: 'Sterile Urine', referenceRangeNote: noteVar },
          { parameterCode: 'UC-SENS', name: 'Antimicrobial Susceptibility Panel', description: 'Sensitivity/resistance pattern when significant growth is present.', specimenType: 'Sterile Urine', referenceRangeNote: noteVar },
        ],
      },
    ],
  },

  // Category 9: Fertility & Reproductive Hormonal Disorders (3)
  {
    code: 'FR-T-013',
    shortName: 'Beta HCG',
    aliases: ['Beta HCG', 'hCG', 'Pregnancy Hormone Test'],
    diseaseCategorySlug: 'fertility-reproductive-hormonal-disorders',
    displayOrderInCategory: 1,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'No special fasting is required.',
    shortDescription: 'Quantitative measurement of Human Chorionic Gonadotropin hormone in blood.',
    aboutTest:
      'Beta-HCG is a hormone produced primarily during pregnancy by developing placental cells, and is measured quantitatively in serum for early detection and monitoring.',
    clinicalPurpose: 'Supports confirmation and early monitoring of pregnancy as well as specialized gynecological or clinical assessments.',
    indications: ['Early pregnancy confirmation', 'Serial monitoring in early pregnancy or fertility treatment', 'Clinical evaluation directed by a gynecologist'],
    whatItMeasures: 'Quantifies serum Beta Human Chorionic Gonadotropin concentration.',
    generalResultInformation:
      'Results are interpreted alongside gestational timeline, serial doubling trends, and pelvic ultrasound findings.',
    limitations: 'Single measurements require clinical correlation with last menstrual period or ultrasound timing.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000007/beta-hcg-pregnancy-hormone',
    expectedTitleKeywords: ['beta hcg', 'hcg'],
    parameterGroups: [
      {
        groupId: 'bhcg-main',
        title: 'Beta HCG Serum Quantitative',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'BHCG-01', name: 'Beta Human Chorionic Gonadotropin', abbreviation: 'Beta-HCG', description: 'Quantitative serum concentration of Beta-HCG hormone.', unit: 'mIU/mL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-024',
    shortName: 'Prolactin Serum',
    aliases: ['Prolactin', 'PRL', 'Serum Prolactin'],
    diseaseCategorySlug: 'fertility-reproductive-hormonal-disorders',
    displayOrderInCategory: 2,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'Collect sample ideally 2–3 hours after waking up in a calm resting state; avoid strenuous exercise or breast stimulation before collection.',
    shortDescription: 'Measures pituitary prolactin hormone involved in lactation, menstrual regularity, and reproductive balance.',
    aboutTest:
      'Prolactin is secreted by the anterior pituitary gland. Beyond its essential role in lactation, balanced prolactin supports normal ovarian and testicular hormone signaling.',
    clinicalPurpose: 'Ordered during fertility evaluations, irregular periods, galactorrhea, or pituitary hormone review.',
    indications: ['Irregular menstrual cycles or missed periods', 'Fertility or ovulation evaluation', 'Evaluating unexplained headaches or elevated hormone symptoms'],
    whatItMeasures: 'Quantifies serum Prolactin concentration.',
    generalResultInformation:
      'Mild transient elevations can result from stress, sleep, or medications; persistent elevations warrant endocrinology or gynecology follow-up.',
    limitations: 'Sensitive to stress, recent sleep, and several psychiatric or gastric medications.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000003/prolactin',
    expectedTitleKeywords: ['prolactin'],
    parameterGroups: [
      {
        groupId: 'prl-main',
        title: 'Serum Prolactin',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'PRL-01', name: 'Serum Prolactin', abbreviation: 'PRL', description: 'Anterior pituitary prolactin hormone level.', unit: 'ng/mL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-032',
    shortName: 'Testosterone Total',
    aliases: ['Testosterone Total', 'Serum Testosterone', 'Androgen Test'],
    diseaseCategorySlug: 'fertility-reproductive-hormonal-disorders',
    displayOrderInCategory: 3,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'Morning blood collection between 7:00 AM and 10:00 AM is generally recommended due to daily hormone rhythm.',
    shortDescription: 'Measures total circulating testosterone hormone in men and women.',
    aboutTest:
      'Testosterone is the principal androgen hormone influencing muscle mass, bone density, mood, fertility, and reproductive development, and is evaluated in both men and women under specific clinical indications.',
    clinicalPurpose: 'Supports evaluation of low libido, male infertility, delayed/early puberty, or suspected polycystic ovary syndrome (PCOS) in women.',
    indications: ['Male vitality or fertility evaluation', 'Evaluating PCOS or excess hair growth in women', 'Monitoring hormone therapy'],
    whatItMeasures: 'Quantifies Total Serum Testosterone.',
    generalResultInformation:
      'Values depend strongly on sex, age, and morning collection timing, and are reviewed alongside LH, FSH, or SHBG when needed.',
    limitations: 'Does not separately measure free bioavailable testosterone without SHBG or Free Testosterone testing.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000006/testosterone-total',
    expectedTitleKeywords: ['testosterone'],
    parameterGroups: [
      {
        groupId: 'testo-main',
        title: 'Testosterone Total',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'TESTO-01', name: 'Total Serum Testosterone', abbreviation: 'Total Testosterone', description: 'Total circulating testosterone (bound + free).', unit: 'ng/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },

  // Category 10: Infectious & Communicable Diseases (4)
  {
    code: 'FR-T-025',
    shortName: 'HIV 1 & 2 Screening',
    aliases: ['HIV 1&2', 'HIV Screening', 'HIV Antibodies'],
    diseaseCategorySlug: 'infectious-communicable-diseases',
    displayOrderInCategory: 1,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'No fasting required. Results are maintained under strict patient privacy protocols.',
    shortDescription: 'Screening immunoassay for HIV-1 and HIV-2 antibodies (verify exact assay generation with lab).',
    aboutTest:
      'This serological screening test looks for antibodies against Human Immunodeficiency Virus types 1 and 2. Verify whether the selected Pathline laboratory utilizes a 3rd-gen antibody or 4th-gen antigen/antibody screening assay.',
    clinicalPurpose: 'Routine confidential screening, antenatal care, pre-surgical checks, or post-exposure follow-up after the recommended window period.',
    indications: ['Preventive sexual health screening', 'Antenatal/pre-operative protocols', 'Post-exposure clinical screening'],
    whatItMeasures: 'Detects qualitative reactivity to HIV-1 and HIV-2 antibodies.',
    generalResultInformation:
      'A non-reactive result outside the window period is reassuring, whereas any reactive screening result strictly requires confirmatory testing per national clinical guidelines.',
    limitations: 'A screening assay may miss very early acute infection before antibody seroconversion (window period).',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100014899/hiv-1-2-antibodies-screening-test',
    expectedTitleKeywords: ['hiv'],
    manualReviewNote: 'Verify exact assay methodology (3rd-gen antibody vs 4th-gen combo p24) with executing laboratory before updating report template.',
    parameterGroups: [
      {
        groupId: 'hiv-main',
        title: 'HIV 1 & 2 Antibodies Screening Test',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'HIV-01', name: 'HIV 1 & 2 Screening Result', abbreviation: 'HIV 1&2 Screen', description: 'Qualitative immunoassay screening for HIV-1 and HIV-2 antibodies.', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-031',
    shortName: 'HBsAg Qualitative',
    aliases: ['HBsAg', 'Hepatitis B Surface Antigen', 'Hep B Screen'],
    diseaseCategorySlug: 'infectious-communicable-diseases',
    displayOrderInCategory: 2,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'No fasting required.',
    shortDescription: 'Qualitative screening test for Hepatitis B Surface Antigen (HBsAg) in serum.',
    aboutTest:
      'Hepatitis B Surface Antigen (HBsAg) is a viral surface protein detectable during acute or chronic Hepatitis B infection.',
    clinicalPurpose: 'Used for viral hepatitis screening, pre-operative clearance, antenatal screening, and pre-vaccination checks.',
    indications: ['Elevated liver enzymes (SGPT/SGOT)', 'Antenatal or surgical screening', 'Routine Hepatitis B screening'],
    whatItMeasures: 'Detects qualitative presence (Reactive / Non-Reactive) of Hepatitis B Surface Antigen.',
    generalResultInformation:
      'A reactive HBsAg test requires follow-up confirmation, liver panel evaluation, and specialist guidance.',
    limitations: 'Does not measure viral DNA load or immunity status (Anti-HBs), and methodology (Rapid vs ELISA/CLIA) varies by lab.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000191/hepatitis-b-surface-antigen-hbsag',
    expectedTitleKeywords: ['hbsag', 'hepatitis b'],
    manualReviewNote: 'Confirm qualitative methodology (CLIA/ELISA vs rapid immunochromatography) at fulfilling lab.',
    parameterGroups: [
      {
        groupId: 'hbsag-main',
        title: 'HBsAg Qualitative',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'HBSAG-01', name: 'Hepatitis B Surface Antigen (Qualitative)', abbreviation: 'HBsAg', description: 'Qualitative detection of Hepatitis B viral surface antigen.', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-035',
    shortName: 'HCV Qualitative',
    aliases: ['HCV Qualitative', 'Anti-HCV', 'Hepatitis C Screen'],
    diseaseCategorySlug: 'infectious-communicable-diseases',
    displayOrderInCategory: 3,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'No special fasting is required.',
    shortDescription: 'Qualitative antibody screening test for Hepatitis C Virus exposure.',
    aboutTest:
      'The Hepatitis C Qualitative test screens serum for antibodies produced in response to Hepatitis C Virus (HCV) exposure.',
    clinicalPurpose: 'Screening test recommended during liver disease workup, pre-surgical checks, or blood safety protocols.',
    indications: ['Unexplained persistent elevation of liver enzymes', 'Routine viral hepatitis screening', 'Pre-procedure clearance'],
    whatItMeasures: 'Detects qualitative presence of anti-HCV antibodies.',
    generalResultInformation:
      'A reactive antibody screen indicates prior or active exposure and requires confirmatory HCV RNA PCR testing to check for active viral replication.',
    limitations: 'Rapid and chemiluminescent antibody assays have distinct sensitivity profiles; confirm exact method with partner laboratory.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100003726/hepatitis-c-rapid-hcv-antibody',
    expectedTitleKeywords: ['hepatitis c', 'hcv'],
    manualReviewNote: 'Reference page covers Hepatitis C Rapid Antibody; ensure lab offering confirms exact Rapid vs ELISA/CLIA assay used.',
    parameterGroups: [
      {
        groupId: 'hcv-main',
        title: 'HCV Qualitative Screening',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'HCV-01', name: 'Anti-HCV Antibody (Qualitative)', abbreviation: 'Anti-HCV', description: 'Qualitative screening for Hepatitis C virus antibodies.', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-034',
    shortName: 'Widal Slide Test',
    aliases: ['Widal', 'Typhoid Test', 'Widal Slide Agglutination'],
    diseaseCategorySlug: 'infectious-communicable-diseases',
    displayOrderInCategory: 4,
    testType: 'PANEL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'No fasting required. Inform the clinician of any recent typhoid vaccination or prior antibiotics.',
    shortDescription: 'Serological slide agglutination screen for Salmonella Typhi and Paratyphi antibodies.',
    aboutTest:
      'The Widal Slide Agglutination Test checks for O and H antibodies against Salmonella enterica serotypes associated with enteric fever (typhoid/paratyphoid).',
    clinicalPurpose: 'Supportive screening tool for prolonged fever after the first week of symptoms, interpreted alongside blood culture or TyphiDot.',
    indications: ['Fever lasting more than 5–7 days', 'Abdominal discomfort or loss of appetite with fever'],
    whatItMeasures: 'Evaluates agglutination reaction against Salmonella Typhi O, H and Paratyphi AH, BH antigens.',
    generalResultInformation:
      'Because antibodies take time to rise and baseline titers exist in endemic regions, results must be interpreted clinically and paired with blood culture when appropriate.',
    limitations: 'Slide agglutination has lower specificity than blood culture or paired rising tube titers and may cross-react in other febrile illnesses.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000264/widal-test',
    expectedTitleKeywords: ['widal', 'typhoid'],
    manualReviewNote: 'Distinguish slide agglutination from quantitative tube Widal and Blood Culture methodologies.',
    parameterGroups: [
      {
        groupId: 'widal-main',
        title: 'Widal Slide Agglutination Test',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'WID-TO', name: 'Salmonella Typhi "O" Antigen', description: 'Somatic O antibody agglutination titer.', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'WID-TH', name: 'Salmonella Typhi "H" Antigen', description: 'Flagellar H antibody agglutination titer.', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'WID-AH', name: 'Salmonella Paratyphi "AH" Antigen', description: 'Paratyphi A antibody agglutination titer.', specimenType: 'Serum', referenceRangeNote: noteVar },
          { parameterCode: 'WID-BH', name: 'Salmonella Paratyphi "BH" Antigen', description: 'Paratyphi B antibody agglutination titer.', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },

  // Category 11: Inflammatory & Autoimmune Diseases (2)
  {
    code: 'FR-T-014',
    shortName: 'CRP (Quantitative)',
    aliases: ['CRP', 'C Reactive Protein', 'C-Reactive Protein'],
    diseaseCategorySlug: 'inflammatory-autoimmune-diseases',
    displayOrderInCategory: 1,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'No special fasting is required.',
    shortDescription: 'Quantitative acute-phase inflammatory protein marker produced by the liver.',
    aboutTest:
      'C-Reactive Protein (CRP) rises rapidly in response to systemic inflammation, infection, or tissue injury, making quantitative CRP useful for tracking inflammatory activity over time.',
    clinicalPurpose: 'Supports evaluation of acute infections, inflammatory joint conditions, and treatment response monitoring.',
    indications: ['Fever, swelling, or suspected infection', 'Monitoring autoimmune or postoperative inflammation'],
    whatItMeasures: 'Quantifies serum C-Reactive Protein concentration.',
    generalResultInformation:
      'Elevated CRP signals active inflammation in the body and is interpreted together with clinical findings and complete blood count.',
    limitations: 'Non-specific marker; cannot pinpoint the anatomical source of inflammation by itself.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100011426/c-reactive-protein-crp-quantitative',
    expectedTitleKeywords: ['crp', 'c-reactive protein'],
    parameterGroups: [
      {
        groupId: 'crp-main',
        title: 'C-Reactive Protein (Quantitative)',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'CRP-01', name: 'C-Reactive Protein (Quantitative)', abbreviation: 'CRP', description: 'Quantitative serum concentration of acute-phase CRP.', unit: 'mg/L', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-033',
    shortName: 'Rheumatoid Factor',
    aliases: ['Rheumatoid Factor', 'RA Factor', 'RF Quantitative'],
    diseaseCategorySlug: 'inflammatory-autoimmune-diseases',
    displayOrderInCategory: 2,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'No fasting required.',
    shortDescription: 'Quantitative autoimmune antibody test supporting evaluation of joint pain and rheumatoid conditions.',
    aboutTest:
      'Rheumatoid Factor (RF) measures autoantibodies directed against the Fc region of IgG antibodies, often associated with rheumatoid arthritis and certain chronic inflammatory disorders.',
    clinicalPurpose: 'Ordered alongside clinical exam, anti-CCP, CRP, or ESR when investigating symmetrical joint pain and morning stiffness.',
    indications: ['Symmetrical pain or swelling in small joints of hands/feet', 'Prolonged morning joint stiffness'],
    whatItMeasures: 'Quantifies Rheumatoid Factor concentration in serum.',
    generalResultInformation:
      'Positive RF supports rheumatologic assessment when matched with symptoms, while a negative RF does not exclude seronegative arthritis.',
    limitations: 'Low-titer positive RF can appear in healthy older adults or chronic viral infections.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100005145/rheumatoid-factor-rf-quantitative',
    expectedTitleKeywords: ['ra factor', 'rheumatoid'],
    parameterGroups: [
      {
        groupId: 'rf-main',
        title: 'Rheumatoid Factor (Quantitative)',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'RF-01', name: 'Rheumatoid Factor (Quantitative)', abbreviation: 'RF / RA Factor', description: 'Quantitative serum level of rheumatoid autoantibodies.', unit: 'IU/mL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },

  // Category 12: Vitamin Deficiency & Bone Health (2)
  {
    code: 'FR-T-016',
    shortName: 'Vitamin B12',
    aliases: ['Vitamin B12', 'Cyanocobalamin', 'B12'],
    diseaseCategorySlug: 'vitamin-deficiency-bone-health',
    displayOrderInCategory: 1,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'No fasting required; inform the phlebotomist if taking B12 injections or oral multivitamins.',
    shortDescription: 'Measures circulating Vitamin B12 essential for nerve signaling and red blood cell formation.',
    aboutTest:
      'Vitamin B12 (Cyanocobalamin) is vital for DNA synthesis, healthy red blood cell maturation, and peripheral nerve myelin maintenance.',
    clinicalPurpose: 'Evaluates causes of tingling/numbness in hands or feet, fatigue, memory complaints, or macrocytic anemia.',
    indications: ['Vegetarian/vegan dietary screening', 'Tingling sensations or chronic tiredness', 'Elevated MCV on CBC'],
    whatItMeasures: 'Quantifies serum Vitamin B12 concentration.',
    generalResultInformation:
      'Low levels indicate potential nutritional or malabsorption-related deficiency that physicians treat with oral or parenteral supplementation.',
    limitations: 'High-dose recent supplements can elevate blood values temporarily.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100001690/vitamin-b12-cyanocobalamin',
    expectedTitleKeywords: ['vitamin b12', 'b12'],
    parameterGroups: [
      {
        groupId: 'b12-main',
        title: 'Vitamin B12 (Cyanocobalamin)',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'VITB12-01', name: 'Vitamin B12 (Cyanocobalamin)', abbreviation: 'Vit B12', description: 'Circulating serum cobalamin concentration.', unit: 'pg/mL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
  {
    code: 'FR-T-018',
    shortName: 'Vitamin D (25-OH)',
    aliases: ['Vitamin D', '25 Hydroxy Vitamin D', 'Vit D3'],
    diseaseCategorySlug: 'vitamin-deficiency-bone-health',
    displayOrderInCategory: 2,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'No fasting required; note current Vitamin D3 supplementation.',
    shortDescription: 'Assesses circulating 25-hydroxy Vitamin D stores supporting calcium balance and bone health.',
    aboutTest:
      '25-Hydroxy Vitamin D is the most reliable circulating indicator of body Vitamin D status derived from sunlight exposure, diet, and supplements.',
    clinicalPurpose: 'Evaluates generalized body aches, low sun exposure, osteoporosis/osteopenia risk, and calcium regulation.',
    indications: ['Bone or muscular aches', 'Limited sunlight exposure', 'Monitoring Vitamin D supplementation'],
    whatItMeasures: 'Quantifies 25-Hydroxy Vitamin D [25(OH)D] in serum.',
    generalResultInformation:
      'Low levels indicate insufficient Vitamin D stores, which clinicians address through guided dosing and periodic follow-up.',
    limitations: 'Assay standardization can differ slightly between immunoassay and LC-MS/MS platforms.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100003379/vitamin-d-25-hydroxy',
    expectedTitleKeywords: ['vitamin d'],
    parameterGroups: [
      {
        groupId: 'vitd-main',
        title: 'Vitamin D (25-Hydroxy)',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'VITD-01', name: '25-Hydroxy Vitamin D', abbreviation: '25(OH)D', description: 'Primary circulating storage form of Vitamin D.', unit: 'ng/mL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },

  // Category 13: Allergy & Immunological Disorders (1)
  {
    code: 'FR-T-036',
    shortName: 'Immunoglobulin IgE',
    aliases: ['IgE', 'Total IgE', 'Immunoglobulin IgE', 'Allergy Antibody'],
    diseaseCategorySlug: 'allergy-immunological-disorders',
    displayOrderInCategory: 1,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'No special fasting required.',
    shortDescription: 'Measures total circulating IgE antibodies associated with allergic hypersensitivity.',
    aboutTest:
      'Immunoglobulin E (IgE) is a class of antibodies involved in allergic reactions (such as allergic rhinitis, asthma triggers, and eczema) as well as certain parasitic responses.',
    clinicalPurpose: 'Supports initial allergy evaluation when correlated with symptoms and allergen-specific history.',
    indications: ['Frequent sneezing, allergic wheezing, or recurrent hives', 'Eosinophilia on CBC workup'],
    whatItMeasures: 'Quantifies total serum IgE concentration.',
    generalResultInformation:
      'Elevated Total IgE supports an atopic/allergic tendency, though identifying individual triggers requires allergen-specific evaluation.',
    limitations: 'Does not identify which specific food or environmental allergen causes symptoms.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/200009984/total-ige-2',
    expectedTitleKeywords: ['ige'],
    parameterGroups: [
      {
        groupId: 'ige-main',
        title: 'Total Serum IgE',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'IGE-01', name: 'Total Immunoglobulin E', abbreviation: 'Total IgE', description: 'Total serum IgE antibody level.', unit: 'IU/mL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },

  // Category 14: Blood Group & Transfusion Testing (1)
  {
    code: 'FR-T-026',
    shortName: 'Blood Group & Rh',
    aliases: ['Blood Group', 'ABO Rh', 'Blood Typing'],
    diseaseCategorySlug: 'blood-group-transfusion-testing',
    displayOrderInCategory: 1,
    testType: 'PANEL',
    sampleType: 'EDTA Whole Blood',
    fastingRequired: false,
    preparation: 'No fasting required. Ensure valid identity verification during sample collection.',
    shortDescription: 'Identifies your ABO blood type (A, B, AB, O) and Rh(D) factor (Positive or Negative).',
    aboutTest:
      'Blood Group and Rh typing detects A and B surface antigens on red blood cells as well as the Rh(D) antigen to accurately classify blood type.',
    clinicalPurpose: 'Essential for antenatal care (Rh incompatibility prevention), surgeries, emergency documentation, and transfusion safety.',
    indications: ['Antenatal booking check', 'Pre-surgical readiness', 'Personal health identification records'],
    whatItMeasures: 'Determines ABO group (A, B, AB, or O) and Rh(D) antigen status.',
    generalResultInformation:
      'For blood transfusions, formal crossmatching is always additionally required prior to administration.',
    limitations: 'Weak D variants or prior recent transfusions may require specialized immunohematology follow-up.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000056/blood-group-abo-and-rh-typing',
    expectedTitleKeywords: ['blood group', 'abo', 'rh'],
    parameterGroups: [
      {
        groupId: 'bg-main',
        title: 'Blood Group & Rh Typing',
        sampleType: 'EDTA Whole Blood',
        parameters: [
          { parameterCode: 'BG-ABO', name: 'ABO Blood Group', description: 'Classification into A, B, AB, or O group.', specimenType: 'EDTA Whole Blood', referenceRangeNote: 'Qualitative classification' },
          { parameterCode: 'BG-RH', name: 'Rh (D) Factor', description: 'Presence or absence of the D antigen (Positive / Negative).', specimenType: 'EDTA Whole Blood', referenceRangeNote: 'Qualitative classification' },
        ],
      },
    ],
  },

  // Category 15: Adrenal & Hormonal Disorders (1)
  {
    code: 'FR-T-028',
    shortName: 'Cortisol Serum',
    aliases: ['Cortisol', 'Serum Cortisol', 'Morning Cortisol'],
    diseaseCategorySlug: 'adrenal-hormonal-disorders',
    displayOrderInCategory: 1,
    testType: 'INDIVIDUAL',
    sampleType: 'Serum',
    fastingRequired: false,
    preparation: 'Morning sampling (typically 8:00 AM – 9:00 AM) or physician-specified evening timing is essential because cortisol follows a strong daily rhythm. Note steroid usage.',
    shortDescription: 'Measures adrenal cortisol hormone to evaluate pituitary-adrenal hormone balance.',
    aboutTest:
      'Cortisol is a vital steroid hormone secreted by the adrenal glands that regulates metabolism, blood pressure, and stress response, peaking in the early morning and falling late at night.',
    clinicalPurpose: 'Evaluates suspected adrenal insufficiency or excess cortisol secretion alongside ACTH or dynamic suppression tests.',
    indications: ['Unexplained severe fatigue, low blood pressure, or weight shifts', 'Endocrinology evaluation of adrenal function'],
    whatItMeasures: 'Quantifies serum cortisol concentration at a recorded collection time.',
    generalResultInformation:
      'Because cortisol fluctuates steeply throughout the day, exact time of collection and steroid history are critical for interpretation.',
    limitations: 'Single serum cortisol values can be affected by acute stress, illness, oral contraceptives, or exogenous corticosteroids.',
    referenceUrl: 'https://agilusdiagnostics.com/test/new-delhi/100000009/cortisol',
    expectedTitleKeywords: ['cortisol'],
    parameterGroups: [
      {
        groupId: 'cort-main',
        title: 'Serum Cortisol',
        sampleType: 'Serum',
        parameters: [
          { parameterCode: 'CORT-01', name: 'Serum Cortisol', abbreviation: 'Cortisol', description: 'Circulating adrenal glucocorticoid hormone measured at noted collection time.', unit: 'µg/dL', specimenType: 'Serum', referenceRangeNote: noteVar },
        ],
      },
    ],
  },
];
