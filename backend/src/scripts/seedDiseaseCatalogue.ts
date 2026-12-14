import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import {
  DiseaseCategoryTestMapModel,
  HealthCategoryModel,
  TestModel,
} from '../models/Catalogue.js';
import {
  DISEASE_CATEGORIES,
  DISEASE_TEST_SPECS,
  type SeedTestSpec,
} from './diseaseCatalogueData.js';

const isDryRun = process.argv.includes('--dry-run');
const skipUrlCheck = process.argv.includes('--skip-url-check');

const CLEAN_TEST_NAMES: Record<string, string> = {
  'FR-T-001': 'CBC (Complete Blood Count)',
  'FR-T-002': 'HbA1c (Glycated Hemoglobin)',
  'FR-T-003': 'TFT (Thyroid Function Test)',
  'FR-T-004': 'Urine Exam (Routine Urinalysis)',
  'FR-T-005': 'LFT (Liver Function Test)',
  'FR-T-006': 'PP (Post Prandial Blood Sugar)',
  'FR-T-007': 'KFT (Kidney Function Test)',
  'FR-T-008': 'Lipid Profile',
  'FR-T-009': 'Glucose Fasting (FBS)',
  'FR-T-010': 'LFT & KFT (Combined Liver & Kidney Profile)',
  'FR-T-011': 'TSH (Thyroid Stimulating Hormone)',
  'FR-T-012': 'Urine Culture & Sensitivity',
  'FR-T-013': 'Beta HCG (Quantitative)',
  'FR-T-014': 'C-Reactive Protein (CRP Quantitative)',
  'FR-T-015': 'Serum Creatinine',
  'FR-T-016': 'Vitamin B12 (Cyanocobalamin)',
  'FR-T-017': 'ESR (Erythrocyte Sedimentation Rate)',
  'FR-T-018': 'Vitamin D (25-Hydroxy)',
  'FR-T-019': 'Serum Uric Acid',
  'FR-T-020': 'Serum Ferritin',
  'FR-T-021': 'Hemoglobin (Hb)',
  'FR-T-022': 'Glucose Random (RBS)',
  'FR-T-023': 'Thyroid Profile Free (FT3, FT4, TSH)',
  'FR-T-024': 'Serum Prolactin (PRL)',
  'FR-T-025': 'HIV 1 & 2 Antibodies Screening Test',
  'FR-T-026': 'Blood Group & Rh Factor',
  'FR-T-027': 'SGPT (ALT)',
  'FR-T-028': 'Serum Cortisol',
  'FR-T-029': 'Lipid Profile Extended',
  'FR-T-030': 'Total Cholesterol',
  'FR-T-031': 'HBsAg Qualitative',
  'FR-T-032': 'Testosterone Total',
  'FR-T-033': 'Rheumatoid Factor (Serum Quantitative)',
  'FR-T-034': 'Widal Slide Agglutination Test',
  'FR-T-035': 'HCV Qualitative Screening',
  'FR-T-036': 'Immunoglobulin IgE (Total)',
  'FR-T-037': 'Iron Studies (Serum Iron, TIBC & Saturation)',
};

function cleanDisplayTitle(rawName: string): string {
  return rawName
    .replace(/\s+/g, ' ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s*,\s*/g, ', ')
    .trim();
}

function buildTestFaqs(spec: SeedTestSpec, testName: string, turnaroundHours: number) {
  const fastingText = spec.fastingRequired
    ? `Yes, fasting for ${spec.fastingHours ?? 8} hours (with plain water allowed) is recommended prior to sample collection. ${spec.preparation}`
    : `No strict fasting is required for this test. ${spec.preparation}`;

  return [
    {
      question: `What is the ${testName} used for?`,
      answer: `${spec.shortDescription} ${spec.clinicalPurpose}`,
      displayOrder: 1,
      reviewStatus: 'PENDING_REVIEW' as const,
      isActive: true,
    },
    {
      question: `Is fasting required before the ${spec.shortName} test?`,
      answer: fastingText,
      displayOrder: 2,
      reviewStatus: 'PENDING_REVIEW' as const,
      isActive: true,
    },
    {
      question: `What type of sample is collected?`,
      answer: `This test requires a ${spec.sampleType} sample collected cleanly by a trained phlebotomist or laboratory collection specialist.`,
      displayOrder: 3,
      reviewStatus: 'PENDING_REVIEW' as const,
      isActive: true,
    },
    {
      question: `How long does the report take?`,
      answer: `Expected report turnaround from an active Pathline partner laboratory is typically around ${turnaroundHours} hours after sample receipt, subject to clinical validation.`,
      displayOrder: 4,
      reviewStatus: 'PENDING_REVIEW' as const,
      isActive: true,
    },
    {
      question: `Can the sample be collected at home and how do I access my report?`,
      answer:
        'Home sample collection is available in serviceable cities and PIN codes. Once authorized by the laboratory, your digital PDF report is securely accessible inside your Pathline My Reports locker.',
      displayOrder: 5,
      reviewStatus: 'PENDING_REVIEW' as const,
      isActive: true,
    },
  ];
}

async function verifyReferenceUrl(spec: SeedTestSpec) {
  const now = new Date();
  if (skipUrlCheck) {
    return {
      sourceName: 'Agilus Diagnostics (Reference Check Skipped)',
      sourceUrl: spec.referenceUrl,
      sourceType: 'CLIENT_REFERENCE',
      retrievedAt: now,
      lastVerifiedAt: now,
      verificationStatus: 'PENDING' as const,
      reviewNotes: spec.manualReviewNote ?? 'Skipped live check by CLI flag.',
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(spec.referenceUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        sourceName: 'Agilus Diagnostics',
        sourceUrl: spec.referenceUrl,
        sourceType: 'CLIENT_REFERENCE',
        retrievedAt: now,
        lastVerifiedAt: now,
        verificationStatus: 'INACCESSIBLE' as const,
        reviewNotes: `HTTP ${res.status} received when checking reference URL. ${spec.manualReviewNote ?? ''}`.trim(),
      };
    }

    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>(.*?)<\/title>/is);
    const title = titleMatch ? titleMatch[1]!.replace(/\s+/g, ' ').trim() : '';
    const lowerTitle = title.toLowerCase();
    const keywordMatched = spec.expectedTitleKeywords.some((kw) =>
      lowerTitle.includes(kw.toLowerCase()),
    );

    if (!keywordMatched) {
      return {
        sourceName: 'Agilus Diagnostics',
        sourceUrl: spec.referenceUrl,
        sourceType: 'CLIENT_REFERENCE',
        retrievedAt: now,
        lastVerifiedAt: now,
        verificationStatus: 'MISMATCHED' as const,
        reviewNotes:
          spec.manualReviewNote ??
          `Resolved page title "${title}" did not match expected test keywords (${spec.expectedTitleKeywords.join(', ')}). Flagged for manual clinical review.`,
      };
    }

    return {
      sourceName: 'Agilus Diagnostics',
      sourceUrl: spec.referenceUrl,
      sourceType: 'CLIENT_REFERENCE',
      retrievedAt: now,
      lastVerifiedAt: now,
      verificationStatus: 'VERIFIED' as const,
      reviewNotes: spec.manualReviewNote
        ? `Page resolved ("${title}"). Note: ${spec.manualReviewNote}`
        : `Page resolved and verified against title "${title}".`,
    };
  } catch (err) {
    return {
      sourceName: 'Agilus Diagnostics',
      sourceUrl: spec.referenceUrl,
      sourceType: 'CLIENT_REFERENCE',
      retrievedAt: now,
      lastVerifiedAt: now,
      verificationStatus: 'INACCESSIBLE' as const,
      reviewNotes: `Fetch failed (${err instanceof Error ? err.message : 'unknown error'}). ${spec.manualReviewNote ?? ''}`.trim(),
    };
  }
}

async function runSeed() {
  await mongoose.connect(env.MONGO_URI);

  const [existingCats, existingTests, existingMaps] = await Promise.all([
    HealthCategoryModel.find({}).lean(),
    TestModel.find({}).lean(),
    DiseaseCategoryTestMapModel.find({}).lean(),
  ]);

  if (!isDryRun) {
    const backupDir = path.join(process.cwd(), 'backups');
    await fs.mkdir(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    await fs.writeFile(
      path.join(backupDir, `catalogue-backup-${stamp}.json`),
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          categoriesCount: existingCats.length,
          testsCount: existingTests.length,
          mappingsCount: existingMaps.length,
          categories: existingCats,
          tests: existingTests,
          mappings: existingMaps,
        },
        null,
        2,
      ),
      'utf8',
    );
  }

  // Validate all 37 reference URLs concurrently
  const urlResults = await Promise.all(
    DISEASE_TEST_SPECS.map(async (spec) => ({
      code: spec.code,
      result: await verifyReferenceUrl(spec),
    })),
  );
  const urlMap = new Map(urlResults.map((r) => [r.code, r.result]));

  // Upsert 15 disease categories idempotently
  const categoryIdBySlug = new Map<string, mongoose.Types.ObjectId>();
  if (!isDryRun) {
    for (const cat of DISEASE_CATEGORIES) {
      const updated = await HealthCategoryModel.findOneAndUpdate(
        { slug: cat.slug },
        {
          $set: {
            name: cat.name,
            categoryType: 'DISEASE',
            shortDescription: cat.shortDescription,
            description: cat.description,
            illustrationKey: cat.illustrationKey,
            displayOrder: cat.displayOrder,
            isActive: true,
          },
        },
        { upsert: true, new: true },
      );
      categoryIdBySlug.set(cat.slug, updated._id);
    }
  }

  let testsUpdated = 0;
  let mappingsUpserted = 0;
  const diseaseCategoryIds = Array.from(categoryIdBySlug.values());

  if (!isDryRun) {
    // Deactivate old disease-category mappings only for these 15 disease categories before exact upsert
    await DiseaseCategoryTestMapModel.updateMany(
      { categoryId: { $in: diseaseCategoryIds } },
      { $set: { isActive: false } },
    );

    for (const spec of DISEASE_TEST_SPECS) {
      const existing = await TestModel.findOne({ code: spec.code }).lean();
      const rawName = existing?.name ?? spec.shortName;
      const readableName = CLEAN_TEST_NAMES[spec.code] ?? cleanDisplayTitle(rawName);
      const turnaround = existing?.reportTurnaroundHours ?? 24;

      const flatParameters = spec.parameterGroups.flatMap((group, gIdx) =>
        group.parameters.map((p, pIdx) => ({
          ...p,
          displayOrder: gIdx * 100 + pIdx + 1,
          isActive: true,
        })),
      );
      const normalizedGroups = spec.parameterGroups.map((group, gIdx) => ({
        groupId: group.groupId,
        title: group.title,
        sampleType: group.sampleType,
        displayOrder: gIdx + 1,
        isActive: true,
        parameters: group.parameters.map((p, pIdx) => ({
          ...p,
          displayOrder: pIdx + 1,
          isActive: true,
        })),
      }));

      const totalParamCount = Math.max(1, flatParameters.length);
      const refRecord = urlMap.get(spec.code)!;
      const existingRef = existing?.referenceSources?.[0];
      const referenceSources =
        skipUrlCheck &&
        existingRef &&
        (existingRef.verificationStatus === 'VERIFIED' ||
          existingRef.verificationStatus === 'MISMATCHED')
          ? existing.referenceSources
          : [refRecord];

      const updatePayload: Record<string, unknown> = {
        name: readableName,
        shortName: spec.shortName,
        aliases: spec.aliases,
        categorySlug: spec.diseaseCategorySlug,
        categorySlugs: [spec.diseaseCategorySlug],
        testType: spec.testType,
        shortDescription: spec.shortDescription,
        aboutTest: spec.aboutTest,
        clinicalPurpose: spec.clinicalPurpose,
        indications: spec.indications,
        whatItMeasures: spec.whatItMeasures,
        sampleType: spec.sampleType,
        parameterCount: totalParamCount,
        fastingRequired: spec.fastingRequired,
        fastingHours: spec.fastingHours,
        preparation: spec.preparation,
        generalResultInformation: spec.generalResultInformation,
        limitations: spec.limitations,
        homeCollectionAvailable: true,
        labVisitAvailable: true,
        contentReviewStatus: 'PENDING_REVIEW',
        showDoctorSection: false,
        referenceSources,
        faqs: buildTestFaqs(spec, readableName, turnaround),
        parameterGroups: normalizedGroups,
        parameters: flatParameters,
        isActive: true,
      };

      const savedTest = existing
        ? await TestModel.findOneAndUpdate(
            { _id: existing._id },
            { $set: updatePayload },
            { new: true },
          )
        : await TestModel.create({
            code: spec.code,
            name: spec.shortName,
            slug: `franchise-${spec.shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
            mrpPaise: 49900,
            pricePaise: 49900,
            laboratoryName: 'Pathline Partner Laboratory',
            reportTurnaroundHours: 24,
            businessModel: 'FRANCHISE',
            ...updatePayload,
          });

      if (savedTest) {
        testsUpdated += 1;
        const catId = categoryIdBySlug.get(spec.diseaseCategorySlug);
        if (catId) {
          await DiseaseCategoryTestMapModel.updateOne(
            { categoryId: catId, testId: savedTest._id },
            {
              $set: {
                categorySlug: spec.diseaseCategorySlug,
                displayOrder: spec.displayOrderInCategory,
                isActive: true,
              },
            },
            { upsert: true },
          );
          mappingsUpserted += 1;
        }
      }
    }
  }

  const verifiedUrls = urlResults.filter((r) => r.result.verificationStatus === 'VERIFIED').length;
  const mismatchedUrls = urlResults.filter((r) => r.result.verificationStatus === 'MISMATCHED');
  const inaccessibleUrls = urlResults.filter((r) => r.result.verificationStatus === 'INACCESSIBLE');

  const finalDiseaseCategoryCount = await HealthCategoryModel.countDocuments({
    categoryType: 'DISEASE',
    isActive: true,
  });
  const finalActiveMapCount = await DiseaseCategoryTestMapModel.countDocuments({
    categoryId: { $in: diseaseCategoryIds },
    isActive: true,
  });

  console.log(
    JSON.stringify(
      {
        dryRun: isDryRun,
        categoriesSeeded: isDryRun ? DISEASE_CATEGORIES.length : finalDiseaseCategoryCount,
        testsProcessed: DISEASE_TEST_SPECS.length,
        testsUpdated: isDryRun ? 0 : testsUpdated,
        relationshipsCreatedOrUpdated: isDryRun ? 0 : mappingsUpserted,
        activeDiseaseMappingsInDb: isDryRun ? 0 : finalActiveMapCount,
        referenceVerification: {
          total: urlResults.length,
          verified: verifiedUrls,
          mismatchedCount: mismatchedUrls.length,
          inaccessibleCount: inaccessibleUrls.length,
          mismatched: mismatchedUrls.map((m) => ({
            code: m.code,
            url: m.result.sourceUrl,
            note: m.result.reviewNotes,
          })),
          inaccessible: inaccessibleUrls.map((m) => ({
            code: m.code,
            url: m.result.sourceUrl,
            note: m.result.reviewNotes,
          })),
        },
        pendingMedicalReviewCount: DISEASE_TEST_SPECS.length,
      },
      null,
      2,
    ),
  );

  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error(err);
  process.exit(1);
});
