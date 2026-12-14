import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { HealthPackageModel, TestModel } from '../models/Catalogue.js';
import { PlatformSettingModel } from '../models/Governance.js';
import { RoleModel } from '../models/Role.js';
import { computePackageComposition } from '../utils/catalogHelpers.js';

const isDryRun = process.argv.includes('--dry-run');

const EXTRA_BASIC_TESTS = [
  {
    code: 'FR-T-038',
    name: 'Calcium Serum',
    slug: 'franchise-calcium-serum',
    shortName: 'Calcium',
    aliases: ['Calcium', 'Serum Calcium', 'Total Calcium'],
    categorySlug: 'vitamin-deficiency-bone-health',
    sampleType: 'Serum',
    pricePaise: 15000,
    mrpPaise: 15000,
    shortDescription: 'Measures circulating serum calcium supporting bone mineralization and neuromuscular function.',
    parameterName: 'Serum Calcium (Total)',
    unit: 'mg/dL',
  },
  {
    code: 'FR-T-039',
    name: 'SGOT (AST)',
    slug: 'franchise-sgot-ast',
    shortName: 'SGOT',
    aliases: ['SGOT', 'AST', 'Aspartate Aminotransferase'],
    categorySlug: 'liver-diseases',
    sampleType: 'Serum',
    pricePaise: 15000,
    mrpPaise: 15000,
    shortDescription: 'Measures Aspartate Aminotransferase (AST / SGOT) enzyme activity in liver and muscular tissues.',
    parameterName: 'Aspartate Aminotransferase (SGOT / AST)',
    unit: 'U/L',
  },
  {
    code: 'FR-T-040',
    name: 'Triglycerides Serum',
    slug: 'franchise-triglycerides-serum',
    shortName: 'Triglycerides',
    aliases: ['Triglyceride', 'Triglycerides', 'TG'],
    categorySlug: 'cholesterol-cardiovascular-risk-disorders',
    sampleType: 'Serum',
    pricePaise: 18000,
    mrpPaise: 18000,
    shortDescription: 'Measures circulating blood triglycerides used to evaluate metabolic and lipid health.',
    parameterName: 'Serum Triglycerides',
    unit: 'mg/dL',
  },
];

const PACKAGE_TEST_CODE_MAP: Record<string, string[]> = {
  'franchise-advance-health-package': [
    'FR-T-005', // LFT
    'FR-T-003', // TFT
    'FR-T-007', // KFT
    'FR-T-004', // Urine Exam
    'FR-T-008', // Lipid Profile
    'FR-T-001', // CBC
    'FR-T-009', // Glucose Fasting
    'FR-T-016', // Vit B12
    'FR-T-018', // Vit D 25-OH
  ],
  'franchise-super-health-package': [
    'FR-T-005', // LFT
    'FR-T-007', // KFT
    'FR-T-002', // HbA1c
    'FR-T-004', // Urine Exam
    'FR-T-008', // Lipid Profile
    'FR-T-001', // CBC
    'FR-T-009', // Glucose Fasting
    'FR-T-011', // TSH
  ],
  'franchise-basic-health-package': [
    'FR-T-038', // Calcium
    'FR-T-030', // Total Cholesterol
    'FR-T-015', // Creatinine
    'FR-T-039', // SGOT
    'FR-T-027', // SGPT
    'FR-T-011', // TSH
    'FR-T-040', // Triglyceride
    'FR-T-022', // Random Blood Sugar
  ],
  'franchise-complete-health-profile': [
    'FR-T-005', // LFT
    'FR-T-003', // TFT
    'FR-T-037', // Iron Studies
    'FR-T-007', // KFT
    'FR-T-004', // Urine Exam
    'FR-T-002', // HbA1c
    'FR-T-008', // Lipid Profile
    'FR-T-001', // CBC
    'FR-T-033', // RA Factor
    'FR-T-014', // CRP
    'FR-T-009', // Glucose Fasting
    'FR-T-016', // Vit B12
    'FR-T-018', // Vit D
  ],
  'franchise-health-profile-2-0': [
    'FR-T-005', // LFT
    'FR-T-003', // TFT
    'FR-T-037', // Iron Studies
    'FR-T-007', // KFT
    'FR-T-002', // HbA1c
    'FR-T-004', // Urine Exam
    'FR-T-008', // Lipid Profile
    'FR-T-001', // CBC
    'FR-T-009', // Glucose Fasting
    'FR-T-016', // Vit B12
    'FR-T-018', // Vit D
  ],
  'diabetes-heart-care-panel': ['HBA1C-01', 'FR-T-009', 'LIPID-01', 'FR-T-007'],
  'womens-wellness-advance': ['CBC-01', 'FR-T-023', 'FR-T-018', 'FR-T-016', 'FR-T-020'],
};

const PACKAGE_META: Record<
  string,
  {
    packageCode: string;
    shortName: string;
    aliases: string[];
    shortDescription: string;
    recommendedPatientGroup: string;
    fastingRequired: boolean;
    fastingHours?: number;
    preparation: string;
    whyConsider: string[];
    whoBenefits: string[];
  }
> = {
  'franchise-advance-health-package': {
    packageCode: 'PL-PKG-ADV',
    shortName: 'Advance Health Package',
    aliases: ['Advance Health Checkup', 'Full Body Advance Panel', 'Pathline Advance 9-Panel'],
    shortDescription:
      'A 9-test preventive checkup combining CBC, Liver, Kidney, Thyroid (TFT), Lipid Profile, Fasting Sugar, Urinalysis, Vitamin B12, and Vitamin D.',
    recommendedPatientGroup: 'Adults aged 18+ undergoing comprehensive annual preventive health evaluation',
    fastingRequired: true,
    fastingHours: 10,
    preparation: '8–10 hours of overnight fasting is recommended with plain drinking water permitted.',
    whyConsider: [
      'Evaluates essential hematology, liver, kidney, lipid, thyroid, and vitamin markers in one coordinated booking.',
      'Supports clinician-directed assessment of persistent fatigue, metabolic balance, and organ health.',
      'Enables periodic comparison of baseline health parameters over time in your Pathline digital locker.',
    ],
    whoBenefits: [
      'Adults seeking an annual preventive organ and vitamin screening panel',
      'Individuals experiencing unexplained tiredness or dietary micronutrient concerns',
      'Patients monitoring metabolic, lipid, or thyroid trends under medical supervision',
    ],
  },
  'franchise-super-health-package': {
    packageCode: 'PL-PKG-SUP',
    shortName: 'Super Health Package',
    aliases: ['Super Health Checkup', 'Core Metabolic & Organ Panel', 'Pathline Super 8-Panel'],
    shortDescription:
      'An 8-test metabolic and organ screening package covering CBC, LFT, KFT, HbA1c, Fasting Glucose, Lipid Profile, TSH, and Routine Urine.',
    recommendedPatientGroup: 'Adults seeking glycemic, cardiac lipid, liver, kidney, and thyroid screening',
    fastingRequired: true,
    fastingHours: 10,
    preparation: 'Overnight fasting for 8–10 hours prior to morning blood sample collection; plain water is permitted.',
    whyConsider: [
      'Pairs 3-month HbA1c glycemic average with Fasting Blood Glucose for thorough blood sugar review.',
      'Screens core hepatic, renal, lipid, hematology, urinary, and primary TSH thyroid markers.',
    ],
    whoBenefits: [
      'Adults managing or screening for blood sugar and cholesterol trends',
      'Working adults pursuing an annual preventive checkup without excess specialized add-ons',
    ],
  },
  'franchise-basic-health-package': {
    packageCode: 'PL-PKG-BAS',
    shortName: 'Basic Health Package',
    aliases: ['Basic Health Checkup', 'Essential 8-Marker Screen'],
    shortDescription:
      'Foundational 8-test biochemical screen covering Random Blood Sugar, Total Cholesterol, Triglycerides, Creatinine, SGOT, SGPT, Calcium, and TSH.',
    recommendedPatientGroup: 'Adults seeking an accessible baseline metabolic, liver, kidney, and thyroid check',
    fastingRequired: false,
    preparation: 'No strict fasting is required for this package; stay normally hydrated before sample collection.',
    whyConsider: [
      'Reviews key screening enzymes and metabolites across liver, kidney, lipid, bone calcium, and thyroid pathways.',
      'Accessible entry-level checkup that does not require fasting prior to sampling.',
    ],
    whoBenefits: [
      'First-time preventive health screening participants',
      'Follow-up checks when specific organ enzymes or lipids require interval review',
    ],
  },
  'franchise-complete-health-profile': {
    packageCode: 'PL-PKG-CHP',
    shortName: 'Complete Health Profile',
    aliases: ['Complete Full Body Profile', 'Comprehensive 13-Test Health Panel', 'Complete Health Checkup'],
    shortDescription:
      'Comprehensive 13-test profile encompassing LFT, TFT, KFT, CBC, Lipid Profile, HbA1c, Fasting Sugar, Iron Studies, Vitamin B12, Vitamin D, Urine Routine, CRP, and Rheumatoid Factor.',
    recommendedPatientGroup: 'Adults aged 25+ seeking an extensive preventive, autoimmune/inflammatory, anemia, and micronutrient review',
    fastingRequired: true,
    fastingHours: 10,
    preparation: '8–10 hours overnight fasting with plain water only is recommended. Continue prescribed medicines unless advised otherwise by your clinician.',
    whyConsider: [
      'Combines full organ chemistry, iron stores, vitamin levels, and quantitative inflammation/joint markers (CRP, RA Factor).',
      'Helps clinicians assess multi-system wellness, anemia risk, and metabolic status together.',
    ],
    whoBenefits: [
      'Adults with complex fatigue, joint stiffness, or family history of metabolic/autoimmune conditions',
      'Individuals opting for an extensive annual whole-body diagnostic profile',
    ],
  },
  'franchise-health-profile-2-0': {
    packageCode: 'PL-PKG-HP2',
    shortName: 'Health Profile 2.0',
    aliases: ['Health Profile 2.0', 'Enhanced Anemia & Organ Panel'],
    shortDescription:
      'An 11-test health panel pairing core organ profiles (CBC, LFT, KFT, TFT, Lipid, HbA1c, Fasting Sugar, Urine) with Iron Studies, Vitamin B12, and Vitamin D.',
    recommendedPatientGroup: 'Adults prioritizing combined metabolic, endocrine, iron-deficiency, and vitamin screening',
    fastingRequired: true,
    fastingHours: 10,
    preparation: '8–10 hours of overnight fasting is recommended (plain drinking water permitted).',
    whyConsider: [
      'Integrates Iron Studies alongside Vitamin B12 and Vitamin D for deeper nutritional and anemia assessment.',
      'Evaluates glycemic, lipid, liver, kidney, and thyroid function in one single collection visit.',
    ],
    whoBenefits: [
      'Adults evaluating chronic fatigue, anemia risk, or vitamin insufficiency alongside routine metabolic health',
      'Men and women seeking annual comprehensive preventive screening',
    ],
  },
};

function buildDefaultContentBlocks(
  pkgName: string,
  meta: (typeof PACKAGE_META)[string] | undefined,
  includedTests: Array<{ name: string; clinicalRelevance?: string; description?: string; parameterCount: number }>,
  preparation: string,
  shortDescription: string,
) {
  const testSummaryText =
    includedTests.length > 0
      ? includedTests
          .map(
            (t) =>
              `${t.name} (${t.parameterCount} ${t.parameterCount === 1 ? 'parameter' : 'parameters'}): ${
                t.clinicalRelevance || t.description || 'Included in active panel configuration.'
              }`,
          )
      : ['Included test details are linked to active Pathline laboratory test records.'];

  return [
    {
      blockId: 'about',
      sectionKey: 'about',
      heading: `About ${pkgName}`,
      contentType: 'PARAGRAPH' as const,
      content: `${shortDescription} Laboratory testing provides objective biochemical measurements to assist your clinician in health evaluation; results alone do not constitute a medical diagnosis.`,
      listItems: [],
      tableRows: [],
      displayOrder: 1,
      visibility: true,
      reviewStatus: 'PUBLISHED' as const,
      version: 1,
    },
    {
      blockId: 'what-it-measures',
      sectionKey: 'what_it_measures',
      heading: `What Does ${pkgName} Measure?`,
      contentType: 'BULLET_LIST' as const,
      content: 'Each test group included in this package evaluates specific biomarkers:',
      listItems: testSummaryText,
      tableRows: [],
      displayOrder: 2,
      visibility: true,
      reviewStatus: 'PUBLISHED' as const,
      version: 1,
    },
    {
      blockId: 'why-consider',
      sectionKey: 'why_consider',
      heading: 'Why Consider This Health Checkup?',
      contentType: 'NUMBERED_LIST' as const,
      content: 'Clinicians commonly recommend a structured panel for these clinical purposes:',
      listItems: meta?.whyConsider ?? [
        'Supports baseline evaluation of organ and metabolic markers alongside clinical history.',
        'Assists periodic monitoring of ongoing therapies or known risk factors.',
      ],
      tableRows: [],
      displayOrder: 3,
      visibility: true,
      reviewStatus: 'PUBLISHED' as const,
      version: 1,
    },
    {
      blockId: 'who-benefits',
      sectionKey: 'who_benefits',
      heading: 'Who May Benefit From This Package?',
      contentType: 'BULLET_LIST' as const,
      content: 'Appropriate patient groups based on clinical indications:',
      listItems: meta?.whoBenefits ?? [
        'Adults advised by a physician to undergo preventive or follow-up blood screening.',
        'Patients monitoring metabolic, hematological, or organ health indicators.',
      ],
      tableRows: [],
      displayOrder: 4,
      visibility: true,
      reviewStatus: 'PUBLISHED' as const,
      version: 1,
    },
    {
      blockId: 'preparation',
      sectionKey: 'preparation',
      heading: 'Preparation Instructions',
      contentType: 'INFO_NOTE' as const,
      content: `${preparation} Never discontinue prescribed medications without consulting your prescribing healthcare professional.`,
      listItems: [],
      tableRows: [],
      displayOrder: 5,
      visibility: true,
      reviewStatus: 'PUBLISHED' as const,
      version: 1,
    },
    {
      blockId: 'understanding-results',
      sectionKey: 'understanding_results',
      heading: 'Understanding Test Results',
      contentType: 'WARNING_NOTE' as const,
      content:
        'Reference intervals vary by laboratory methodology, analyzer units, age, sex, and physiological factors. Always review your final laboratory report with a qualified physician rather than self-diagnosing.',
      listItems: [],
      tableRows: [],
      displayOrder: 6,
      visibility: true,
      reviewStatus: 'PUBLISHED' as const,
      version: 1,
    },
  ];
}

function buildDynamicPackageFaqs() {
  return [
    {
      faqId: 'faq-included',
      question: 'What is included in {{packageName}}?',
      answer:
        '{{packageName}} dynamically combines multiple clinical laboratory panels covering {{parameterCount}} calculated parameters. Refer to the Tests Included section above for the exact breakdown.',
      displayOrder: 1,
      reviewStatus: 'PUBLISHED' as const,
      isActive: true,
    },
    {
      faqId: 'faq-price',
      question: 'What is the price of {{packageName}} in {{cityName}}?',
      answer:
        'The current configured price for {{packageName}} in {{cityName}} is {{currentPrice}}, processed by an active approved Pathline laboratory partner.',
      displayOrder: 2,
      reviewStatus: 'PUBLISHED' as const,
      isActive: true,
    },
    {
      faqId: 'faq-fasting',
      question: 'Is fasting required before {{packageName}}?',
      answer:
        'Fasting requirement for {{packageName}}: {{fastingDuration}}. Plain drinking water is permitted during fasting unless instructed otherwise by your doctor.',
      displayOrder: 3,
      reviewStatus: 'PUBLISHED' as const,
      isActive: true,
    },
    {
      faqId: 'faq-turnaround',
      question: 'How long does it take to receive my digital report?',
      answer:
        'Reports from an approved fulfilling laboratory are expected {{reportTurnaroundTime}} after specimen receipt and are delivered securely inside My Reports.',
      displayOrder: 4,
      reviewStatus: 'PUBLISHED' as const,
      isActive: true,
    },
    {
      faqId: 'faq-home-collection',
      question: 'Is home sample collection available and how do I book?',
      answer:
        'Yes, doorstep home collection is available across serviceable PIN codes. Click Book Now or Add to Cart to verify serviceability, choose your patient profile, and reserve a collection slot.',
      displayOrder: 5,
      reviewStatus: 'PUBLISHED' as const,
      isActive: true,
    },
  ];
}

async function runMigration() {
  await mongoose.connect(env.MONGO_URI);

  const [existingPkgs, existingTests, existingSettings, existingRoles] = await Promise.all([
    HealthPackageModel.find({}).lean(),
    TestModel.find({}).lean(),
    PlatformSettingModel.find({}).lean(),
    RoleModel.find({}).lean(),
  ]);

  if (!isDryRun) {
    const backupDir = path.join(process.cwd(), 'backups');
    await fs.mkdir(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    await fs.writeFile(
      path.join(backupDir, `packages-backup-${stamp}.json`),
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          packagesCount: existingPkgs.length,
          testsCount: existingTests.length,
          packages: existingPkgs,
          tests: existingTests,
          settings: existingSettings,
          roles: existingRoles,
        },
        null,
        2,
      ),
      'utf8',
    );
  }

  if (!isDryRun) {
    // 1. Seed MEDICAL_REVIEWER role & ensure default platform support/doctor visibility settings exist
    await RoleModel.updateOne(
      { code: 'MEDICAL_REVIEWER' },
      {
        $setOnInsert: {
          code: 'MEDICAL_REVIEWER',
          name: 'Medical Content Reviewer',
          description: 'Reviews and approves medical content blocks, FAQs, and reference ranges.',
          portal: 'admin',
          permissions: ['catalogue.read', 'medical.review'],
          isSystem: true,
        },
      },
      { upsert: true },
    );

    const defaultSettings = [
      {
        key: 'support_phone',
        category: 'Support & Booking Assistance',
        value: '+91 1800-000-2400',
        description: 'Primary customer helpline displayed on Package & Test Details pages',
      },
      {
        key: 'support_whatsapp',
        category: 'Support & Booking Assistance',
        value: '9118000002400',
        description: 'Official Pathline WhatsApp number (digits with country code) for booking assistance',
      },
      {
        key: 'support_email',
        category: 'Support & Booking Assistance',
        value: 'care@pathlinehealth.in',
        description: 'Patient care email address',
      },
      {
        key: 'show_doctor_reviewer_section',
        category: 'Medical Governance',
        value: 'false',
        description: 'Global toggle controlling whether configured Medical Reviewer section is shown publicly',
      },
    ];
    for (const setting of defaultSettings) {
      await PlatformSettingModel.updateOne(
        { key: setting.key },
        { $setOnInsert: setting },
        { upsert: true },
      );
    }

    // 2. Ensure Calcium, SGOT, Triglycerides master tests exist for Basic Health Package
    for (const extra of EXTRA_BASIC_TESTS) {
      await TestModel.updateOne(
        { code: extra.code },
        {
          $setOnInsert: {
            code: extra.code,
            name: extra.name,
            slug: extra.slug,
            shortName: extra.shortName,
            aliases: extra.aliases,
            categorySlug: extra.categorySlug,
            categorySlugs: [extra.categorySlug],
            testType: 'INDIVIDUAL',
            sampleType: extra.sampleType,
            parameterCount: 1,
            fastingRequired: false,
            preparation: 'No special fasting required unless combined with a fasting panel.',
            reportTurnaroundHours: 24,
            mrpPaise: extra.mrpPaise,
            pricePaise: extra.pricePaise,
            laboratoryName: 'Pathline Franchise Network',
            businessModel: 'FRANCHISE',
            shortDescription: extra.shortDescription,
            contentReviewStatus: 'PENDING_REVIEW',
            clinicalReviewed: false,
            isActive: true,
            parameters: [
              {
                parameterCode: `${extra.code}-01`,
                name: extra.parameterName,
                abbreviation: extra.shortName,
                description: extra.shortDescription,
                unit: extra.unit,
                specimenType: extra.sampleType,
                referenceRangeNote: 'Reference intervals vary by laboratory methodology, age, and sex.',
                displayOrder: 1,
                isActive: true,
              },
            ],
            parameterGroups: [
              {
                groupId: `${extra.code.toLowerCase()}-main`,
                title: extra.name,
                sampleType: extra.sampleType,
                displayOrder: 1,
                isActive: true,
                parameters: [
                  {
                    parameterCode: `${extra.code}-01`,
                    name: extra.parameterName,
                    abbreviation: extra.shortName,
                    description: extra.shortDescription,
                    unit: extra.unit,
                    specimenType: extra.sampleType,
                    referenceRangeNote: 'Reference intervals vary by laboratory methodology, age, and sex.',
                    displayOrder: 1,
                    isActive: true,
                  },
                ],
              },
            ],
          },
        },
        { upsert: true },
      );
    }
  }

  const allTests = await TestModel.find({ isActive: true }).lean();
  const testsByCode = new Map(allTests.map((t) => [t.code.toUpperCase(), t]));
  const testsById = new Map(allTests.map((t) => [String(t._id), t]));

  let packagesUpdated = 0;
  let totalParametersConfigured = 0;

  for (const pkg of existingPkgs) {
    const mappedCodes = PACKAGE_TEST_CODE_MAP[pkg.slug];
    const resolvedTestIds: mongoose.Types.ObjectId[] = [];
    const resolvedTestsList: typeof allTests = [];

    if (mappedCodes) {
      for (const code of mappedCodes) {
        const t = testsByCode.get(code.toUpperCase());
        if (t) {
          resolvedTestIds.push(t._id);
          resolvedTestsList.push(t);
        }
      }
    } else {
      for (const tid of pkg.includedTestIds ?? []) {
        const t = testsById.get(String(tid));
        if (t) {
          resolvedTestIds.push(t._id);
          resolvedTestsList.push(t);
        }
      }
    }

    const composition = computePackageComposition(
      {
        name: pkg.name,
        includedTestNames: pkg.includedTestNames ?? [],
        includedTestIds: resolvedTestIds,
        includedTestsConfig: [],
      },
      resolvedTestsList,
    );

    const meta = PACKAGE_META[pkg.slug];
    const isFranchise =
      pkg.slug.startsWith('franchise-') || /franchise\s+network/i.test(pkg.laboratoryName);
    const shortDesc =
      meta?.shortDescription ||
      pkg.shortDescription ||
      `${pkg.name} evaluates ${composition.testCount || pkg.includedTestNames.length} diagnostic panels (${composition.uniqueParameterCount || pkg.parameterCount} parameters).`;
    const preparation = meta?.preparation || pkg.preparation;
    const fastingReq = meta ? meta.fastingRequired : pkg.fastingRequired;
    const fastingHrs = meta?.fastingHours ?? pkg.fastingHours;

    totalParametersConfigured += composition.uniqueParameterCount || pkg.parameterCount;

    if (!isDryRun) {
      const contentBlocks = buildDefaultContentBlocks(
        pkg.name,
        meta,
        composition.includedTests,
        preparation,
        shortDesc,
      );
      const dynamicFaqs = buildDynamicPackageFaqs();

      await HealthPackageModel.updateOne(
        { _id: pkg._id },
        {
          $set: {
            packageCode:
              meta?.packageCode ??
              `PL-PKG-${pkg.slug.slice(0, 4).toUpperCase()}`,
            shortName: meta?.shortName ?? pkg.name,
            aliases: meta?.aliases ?? [pkg.name],
            businessModel: isFranchise ? 'FRANCHISE' : 'COLLABORATION',
            includedTestIds: resolvedTestIds,
            includedTestsConfig: resolvedTestIds.map((id, idx) => ({
              testId: id,
              displayOrder: idx + 1,
              isRequired: true,
              isActive: true,
              configurationVersion: 1,
            })),
            includedTestNames:
              composition.includedTests.length > 0
                ? composition.includedTests.map((t) => t.name)
                : pkg.includedTestNames,
            testCount: composition.testCount || pkg.testCount || pkg.includedTestNames.length,
            parameterCount: Math.max(1, composition.uniqueParameterCount || pkg.parameterCount),
            sampleTypes:
              composition.sampleTypes.length > 0
                ? composition.sampleTypes
                : ['Blood (EDTA / Serum)'],
            shortDescription: shortDesc,
            description: pkg.description || shortDesc,
            recommendedPatientGroup:
              meta?.recommendedPatientGroup ??
              pkg.recommendedPatientGroup ??
              'Adults advised clinical health screening',
            fastingRequired: fastingReq,
            fastingHours: fastingHrs,
            preparation,
            labVisitAvailable: true,
            collectionChargesPaise: 0,
            showDoctorSection: false,
            medicalContentBlocks: contentBlocks,
            faqs: dynamicFaqs,
            seo: {
              metaTitle: `${pkg.name} — Price, Included Tests & Home Collection | Pathline`,
              metaDescription: shortDesc.slice(0, 155),
              indexable: true,
            },
            publicationStatus: pkg.isActive ? 'PUBLISHED' : 'DRAFT',
            medicalReviewStatus: isFranchise ? 'PENDING' : 'APPROVED',
          },
        },
      );
      packagesUpdated += 1;
    }
  }

  console.log(
    JSON.stringify(
      {
        dryRun: isDryRun,
        existingPackagesMigrated: isDryRun ? existingPkgs.length : packagesUpdated,
        testsInMasterCatalog: allTests.length,
        totalUniqueParametersAcrossPackages: totalParametersConfigured,
        franchisePackagesPendingClinicalReview: existingPkgs.filter((p) =>
          p.slug.startsWith('franchise-'),
        ).length,
      },
      null,
      2,
    ),
  );

  await mongoose.disconnect();
}

runMigration().catch((err) => {
  console.error(err);
  process.exit(1);
});
