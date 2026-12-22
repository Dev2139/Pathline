import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import XLSX from 'xlsx';
import { env } from '../config/env.js';
import { CityModel, ServiceAreaModel, StateModel } from '../models/Location.js';
import { LaboratoryModel } from '../models/Partner.js';
import {
  DiseaseCategoryTestMapModel,
  HealthCategoryModel,
  HealthPackageModel,
  TestModel,
} from '../models/Catalogue.js';
import { computePackageComposition } from '../utils/catalogHelpers.js';
import { CENTRAL_FRANCHISE_LAB_NAME } from '../utils/franchiseCatalogue.js';
import { DISEASE_CATEGORIES, DISEASE_TEST_SPECS } from './diseaseCatalogueData.js';

const isDryRun = process.argv.includes('--dry-run');

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function resolveWorkbookPath(candidates: string[]): string {
  const dirs = [process.cwd(), path.resolve(process.cwd(), 'backend'), path.resolve(process.cwd(), '..')];
  for (const dir of dirs) {
    for (const fileName of candidates) {
      const full = path.join(dir, fileName);
      if (fs.existsSync(full)) return full;
    }
  }
  throw new Error(`Could not locate any of [${candidates.join(', ')}] in ${dirs.join(', ')}`);
}

const EXCEL_DISPLAY_NORMALIZATION: Record<string, { name: string; aliases?: string[] }> = {
  'CBC ( COMPLETE BLOOD COUNT)': {
    name: 'CBC (Complete Blood Count)',
    aliases: ['CBC', 'Complete Blood Count', 'CBC ( COMPLETE BLOOD COUNT)'],
  },
  HBA1C: { name: 'HbA1c (Glycated Hemoglobin)', aliases: ['HbA1c', 'HBA1C', 'Glycosylated Hemoglobin'] },
  'TFT( THYROID FUNCTION TEST)': {
    name: 'TFT (Thyroid Function Test)',
    aliases: ['TFT', 'Thyroid Function Test', 'TFT( THYROID FUNCTION TEST)'],
  },
  'URINE EXAM': {
    name: 'Urine Examination (Routine & Microscopy)',
    aliases: ['Urine Routine', 'Urine Rountine', 'Urine', 'Urine Exam', 'URINE EXAM'],
  },
  'LFT( LIVER FUNCTION TEST)': {
    name: 'LFT (Liver Function Test)',
    aliases: ['LFT', 'Liver Function Test', 'LFT( LIVER FUNCTION TEST)'],
  },
  'PP( POST PRANDIAL)': {
    name: 'PP (Post Prandial Blood Glucose)',
    aliases: ['PP', 'Post Prandial', 'PPBS', 'PP( POST PRANDIAL)'],
  },
  'KFT( KIDNEY FUNCTION TEST)': {
    name: 'KFT (Kidney Function Test)',
    aliases: ['KFT', 'Kidney Function Test', 'RFT', 'KFT( KIDNEY FUNCTION TEST)'],
  },
  'LIPID PROFILE': { name: 'Lipid Profile', aliases: ['Lipid', 'Lipid Profile'] },
  'GLUCOSE FASTING': {
    name: 'Glucose Fasting',
    aliases: ['Fasting Glucose', 'Blood Glucose Fasting', 'Blood Sugar Fasting', 'FBS', 'GLUCOSE FASTING'],
  },
  'LFT&KFT': { name: 'LFT & KFT Combined Panel', aliases: ['LFT & KFT', 'LFT&KFT'] },
  'TSH( THYROID STIMULATING HORMONE)': {
    name: 'TSH (Thyroid Stimulating Hormone)',
    aliases: ['TSH', 'Thyroid Stimulating Hormone', 'TSH( THYROID STIMULATING HORMONE)'],
  },
  'URINE CULTURE': { name: 'Urine Culture', aliases: ['Urine Culture', 'URINE CULTURE'] },
  'BETA HCG': { name: 'Beta HCG', aliases: ['Beta HCG', 'BETA HCG'] },
  'C REACTIVE PROTINE ( QUANTITATIVE)': {
    name: 'C-Reactive Protein (Quantitative)',
    aliases: ['CRP', 'C-Reactive Protein', 'C REACTIVE PROTINE ( QUANTITATIVE)'],
  },
  CREATININE: { name: 'Creatinine', aliases: ['Creatinine', 'Serum Creatinine', 'CREATININE'] },
  'VIT B12 ( CYANOBALAMIN)': {
    name: 'Vitamin B12 (Cyanocobalamin)',
    aliases: ['Vit B12', 'VitB12', 'Vitamin B12', 'VIT B12 ( CYANOBALAMIN)'],
  },
  'ESR ( ERYTHROCYTE SEDIMENTATION RATE)': {
    name: 'ESR (Erythrocyte Sedimentation Rate)',
    aliases: ['ESR', 'ESR ( ERYTHROCYTE SEDIMENTATION RATE)'],
  },
  'VITAMIN D 25  HYDROXY': {
    name: 'Vitamin D 25-Hydroxy',
    aliases: ['Vit D', 'VitD', 'Vitamin D', 'Vitamin D 25 Hydroxy', 'VITAMIN D 25  HYDROXY'],
  },
  'URIC ACID': { name: 'Uric Acid', aliases: ['Uric Acid', 'URIC ACID'] },
  FERRITIN: { name: 'Ferritin', aliases: ['Ferritin', 'FERRITIN'] },
  'Hb( HEMOGLOBIN)': { name: 'Hb (Hemoglobin)', aliases: ['Hb', 'Hemoglobin', 'Hb( HEMOGLOBIN)'] },
  'GLUCOSE RANDOM': {
    name: 'Glucose Random',
    aliases: ['Random Blood Sugar', 'RBS', 'Glucose Random', 'GLUCOSE RANDOM'],
  },
  'THYROID PROFILE FREE': {
    name: 'Thyroid Profile Free (FT3, FT4, TSH)',
    aliases: ['Free Thyroid Profile', 'FT3 FT4 TSH', 'THYROID PROFILE FREE'],
  },
  'PROLACTIN,SERUM': { name: 'Prolactin, Serum', aliases: ['Prolactin', 'PROLACTIN,SERUM'] },
  'HIV1&2 ANTIBODIES , SCREENING TEST': {
    name: 'HIV 1 & 2 Antibodies Screening Test',
    aliases: ['HIV 1&2', 'HIV Screening', 'HIV1&2 ANTIBODIES , SCREENING TEST'],
  },
  'BLOOD GROUP & Rh FACTOR': {
    name: 'Blood Group & Rh Factor',
    aliases: ['Blood Group', 'ABO Rh', 'BLOOD GROUP & Rh FACTOR'],
  },
  'SGPT(ALT)': { name: 'SGPT (ALT)', aliases: ['SGPT', 'ALT', 'SGPT(ALT)'] },
  'CORTISOL SERUM': { name: 'Cortisol Serum', aliases: ['Cortisol', 'CORTISOL SERUM'] },
  'LIPID PROFILE EXTENDED': {
    name: 'Lipid Profile Extended',
    aliases: ['Extended Lipid Profile', 'LIPID PROFILE EXTENDED'],
  },
  'CHOLESTROL TOTAL': {
    name: 'Cholesterol Total',
    aliases: ['Cholesterol', 'Total Cholesterol', 'CHOLESTROL TOTAL'],
  },
  'HBsAG QUALITATIVE': { name: 'HBsAg Qualitative', aliases: ['HBsAg', 'HBsAG QUALITATIVE'] },
  'TESTOSTERONE TOTAL': {
    name: 'Testosterone Total',
    aliases: ['Testosterone', 'TESTOSTERONE TOTAL'],
  },
  'RHEUMATOID FACTOR,SERUM ( QUANTITATIVE)': {
    name: 'Rheumatoid Factor, Serum (Quantitative)',
    aliases: ['RA', 'RA Factor', 'Rheumatoid Factor', 'RHEUMATOID FACTOR,SERUM ( QUANTITATIVE)'],
  },
  'WIDAL SLIDE AGGLUTINATION TEST': {
    name: 'Widal Slide Agglutination Test',
    aliases: ['Widal Test', 'Widal', 'WIDAL SLIDE AGGLUTINATION TEST'],
  },
  'HCV QUALITATIVE': { name: 'HCV Qualitative', aliases: ['Anti-HCV', 'HCV', 'HCV QUALITATIVE'] },
  'IMMUNOGLOBULIN IgE': {
    name: 'Immunoglobulin IgE',
    aliases: ['IgE', 'Total IgE', 'IMMUNOGLOBULIN IgE'],
  },
  'IRON STUDIES': { name: 'Iron Studies', aliases: ['Iron Profile', 'IRON STUDIES'] },
};

const COMPONENT_TO_CODE: Record<string, string> = {
  LFT: 'FR-T-005',
  TFT: 'FR-T-003',
  KFT: 'FR-T-007',
  URINE: 'FR-T-004',
  'URINE ROUTINE': 'FR-T-004',
  'URINE ROUNTINE': 'FR-T-004',
  'LIPID PROFILE': 'FR-T-008',
  LIPID: 'FR-T-008',
  CBC: 'FR-T-001',
  'BLOOD GLUCOSE FASTING': 'FR-T-009',
  'BLOOD SUGAR FASTING': 'FR-T-009',
  VITB12: 'FR-T-016',
  'VIT B12': 'FR-T-016',
  VITD: 'FR-T-018',
  'VIT D': 'FR-T-018',
  HBA1C: 'FR-T-002',
  TSH: 'FR-T-011',
  'IRON STUDIES': 'FR-T-037',
  RA: 'FR-T-033',
  CRP: 'FR-T-014',
  CHOLESTEROL: 'FR-T-030',
  CREATININE: 'FR-T-015',
  SGPT: 'FR-T-027',
  'RANDOM BLOOD SUGAR': 'FR-T-022',
  CALCIUM: 'FR-T-038',
  SGOT: 'FR-T-039',
  TRIGLYCERIDE: 'FR-T-040',
};

const PACKAGE_RANGES = [
  {
    name: 'Advance Health Package',
    packageCode: 'PL-PKG-ADV',
    slug: 'franchise-advance-health-package',
    categorySlug: 'full-body-checkup',
    nameCol: 'D',
    priceCol: 'E',
    startRow: 2,
    endRow: 13,
    displayOrder: 2,
    featured: true,
    fastingRequired: true,
    fastingHours: 10,
  },
  {
    name: 'Super Health Package',
    packageCode: 'PL-PKG-SUP',
    slug: 'franchise-super-health-package',
    categorySlug: 'full-body-checkup',
    nameCol: 'H',
    priceCol: 'I',
    startRow: 2,
    endRow: 12,
    displayOrder: 3,
    featured: false,
    fastingRequired: true,
    fastingHours: 10,
  },
  {
    name: 'Basic Health Package',
    packageCode: 'PL-PKG-BAS',
    slug: 'franchise-basic-health-package',
    categorySlug: 'full-body-checkup',
    nameCol: 'L',
    priceCol: 'M',
    startRow: 2,
    endRow: 12,
    displayOrder: 1,
    featured: false,
    fastingRequired: false,
  },
  {
    name: 'Complete Health Profile',
    packageCode: 'PL-PKG-CHP',
    slug: 'franchise-complete-health-profile',
    categorySlug: 'full-body-checkup',
    nameCol: 'D',
    priceCol: 'E',
    startRow: 18,
    endRow: 33,
    displayOrder: 5,
    featured: true,
    fastingRequired: true,
    fastingHours: 10,
  },
  {
    name: 'Health Profile 2.0',
    packageCode: 'PL-PKG-HP2',
    slug: 'franchise-health-profile-2-0',
    categorySlug: 'full-body-checkup',
    nameCol: 'H',
    priceCol: 'I',
    startRow: 18,
    endRow: 31,
    displayOrder: 4,
    featured: true,
    fastingRequired: true,
    fastingHours: 10,
  },
] as const;

const INTERNAL_PACKAGE_COMPONENTS: Record<
  string,
  { code: string; name: string; slug: string; shortName: string; aliases: string[]; categorySlug: string; sampleType: string }
> = {
  CALCIUM: {
    code: 'FR-T-038',
    name: 'Calcium Serum',
    slug: 'franchise-calcium-serum',
    shortName: 'Calcium',
    aliases: ['Calcium', 'Serum Calcium', 'Total Calcium'],
    categorySlug: 'vitamin-deficiency-bone-health',
    sampleType: 'Serum',
  },
  SGOT: {
    code: 'FR-T-039',
    name: 'SGOT (AST)',
    slug: 'franchise-sgot-ast',
    shortName: 'SGOT',
    aliases: ['SGOT', 'AST', 'Aspartate Aminotransferase'],
    categorySlug: 'liver-diseases',
    sampleType: 'Serum',
  },
  TRIGLYCERIDE: {
    code: 'FR-T-040',
    name: 'Triglycerides Serum',
    slug: 'franchise-triglycerides-serum',
    shortName: 'Triglycerides',
    aliases: ['Triglyceride', 'Triglycerides', 'TG'],
    categorySlug: 'cholesterol-cardiovascular-risk-disorders',
    sampleType: 'Serum',
  },
};

const POPULAR_UTTARAKHAND_CITIES = new Set([
  'haldwani',
  'dehradun',
  'haridwar',
  'roorkee',
  'rishikesh',
  'rudrapur',
  'nainital',
  'almora',
  'pithoragarh',
  'srinagar',
]);

function parseNumberCell(raw: unknown): number {
  const num = Number(String(raw ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(num) ? num : NaN;
}

function parseExcelSources() {
  const pinWorkbookPath = resolveWorkbookPath([
    'Uttarakhand_PIN_Code_List(1).xlsx',
    'Uttarakhand_PIN_Code_List.xlsx',
  ]);
  const rateWorkbookPath = resolveWorkbookPath(['RATE LIST(1).xlsx', 'RATE LIST.xlsx']);

  const pinWb = XLSX.readFile(pinWorkbookPath);
  const pinSheet = pinWb.Sheets['Uttarakhand PINs'] ?? pinWb.Sheets[pinWb.SheetNames[0]!];
  if (!pinSheet) throw new Error('Uttarakhand PINs worksheet not found');

  const pinRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(pinSheet, { defval: '' });
  const pinErrors: string[] = [];
  const seenPins = new Set<string>();
  const geoRecords: Array<{
    state: string;
    district: string;
    city: string;
    area: string;
    pincode: string;
  }> = [];

  pinRows.forEach((row, idx) => {
    const state = String(row['State'] ?? '').trim();
    const district = String(row['District'] ?? '').trim();
    const city = String(row['City / Town'] ?? row['City'] ?? '').trim();
    const area = String(row['Area / Post Office'] ?? row['Area'] ?? '').trim();
    const pincode = String(row['PIN Code'] ?? row['Pincode'] ?? '')
      .trim()
      .replace(/\D/g, '')
      .padStart(6, '0');
    if (!state || !district || !city || !/^[1-9]\d{5}$/.test(pincode)) {
      pinErrors.push(`PIN sheet row ${idx + 2} invalid: ${JSON.stringify(row)}`);
      return;
    }
    if (seenPins.has(pincode)) {
      pinErrors.push(`Duplicate PIN code ${pincode} at row ${idx + 2}`);
      return;
    }
    seenPins.add(pincode);
    geoRecords.push({ state, district, city, area: area || city, pincode });
  });

  const rateWb = XLSX.readFile(rateWorkbookPath);
  const rateSheet = rateWb.Sheets['Sheet1'] ?? rateWb.Sheets[rateWb.SheetNames[0]!];
  if (!rateSheet) throw new Error('RATE LIST Sheet1 not found');

  const clinicalByCode = new Map(DISEASE_TEST_SPECS.map((t) => [t.code, t]));
  const standaloneTests: Array<{
    code: string;
    rawExcelName: string;
    name: string;
    slug: string;
    shortName: string;
    aliases: string[];
    pricePaise: number;
  }> = [];
  const testErrors: string[] = [];

  for (let row = 2; row <= 38; row++) {
    const rawCell = rateSheet[`A${row}`]?.v;
    const priceCell = rateSheet[`B${row}`]?.v;
    if (!rawCell || priceCell === undefined) {
      testErrors.push(`Missing test/price in A${row}:B${row}`);
      continue;
    }
    const rawExcelName = String(rawCell).trim();
    const priceInr = parseNumberCell(priceCell);
    if (!rawExcelName || Number.isNaN(priceInr) || priceInr <= 0) {
      testErrors.push(`Invalid test/price in A${row}:B${row}`);
      continue;
    }
    const code = `FR-T-${String(row - 1).padStart(3, '0')}`;
    const clinical = clinicalByCode.get(code);
    const norm = EXCEL_DISPLAY_NORMALIZATION[rawExcelName];
    const displayName = clinical?.displayName || norm?.name || rawExcelName;
    const aliases = Array.from(
      new Set([
        ...(clinical?.aliases ?? []),
        ...(norm?.aliases ?? []),
        rawExcelName,
      ]),
    );
    standaloneTests.push({
      code,
      rawExcelName,
      name: displayName,
      slug: `franchise-${toSlug(displayName)}`,
      shortName: clinical?.shortName || displayName,
      aliases,
      pricePaise: Math.round(priceInr * 100),
    });
  }

  const packages: Array<{
    name: string;
    packageCode: string;
    slug: string;
    categorySlug: string;
    displayOrder: number;
    featured: boolean;
    fastingRequired: boolean;
    fastingHours?: number;
    declaredMrpInr: number;
    sumComponentsInr: number;
    sellingPriceInr: number;
    mrpDiscrepancyInr: number;
    components: Array<{ rawLabel: string; rateInr: number; resolvedCode: string }>;
  }> = [];
  const packageErrors: string[] = [];

  for (const spec of PACKAGE_RANGES) {
    let declaredMrpInr = NaN;
    let sellingPriceInr = NaN;
    const components: Array<{ rawLabel: string; rateInr: number; resolvedCode: string }> = [];

    for (let r = spec.startRow; r <= spec.endRow; r++) {
      const labelRaw = rateSheet[`${spec.nameCol}${r}`]?.v;
      const valRaw = rateSheet[`${spec.priceCol}${r}`]?.v;
      if (labelRaw === undefined && valRaw === undefined) continue;
      const label = String(labelRaw ?? '').trim();
      const upper = label.toUpperCase();
      if (upper === spec.name.toUpperCase()) continue;
      if (upper === 'TOTAL MRP') {
        declaredMrpInr = parseNumberCell(valRaw);
        continue;
      }
      if (upper === 'RATE') {
        sellingPriceInr = parseNumberCell(valRaw);
        continue;
      }
      const rateInr = parseNumberCell(valRaw);
      const resolvedCode = COMPONENT_TO_CODE[upper];
      if (!resolvedCode || Number.isNaN(rateInr)) {
        packageErrors.push(
          `Unresolved component "${label}" (${valRaw}) in ${spec.name} row ${r}`,
        );
        continue;
      }
      components.push({ rawLabel: label, rateInr, resolvedCode });
    }

    if (Number.isNaN(declaredMrpInr) || Number.isNaN(sellingPriceInr)) {
      packageErrors.push(`Missing TOTAL MRP or RATE for ${spec.name}`);
      continue;
    }

    const sumComponentsInr = components.reduce((s, c) => s + c.rateInr, 0);
    packages.push({
      name: spec.name,
      packageCode: spec.packageCode,
      slug: spec.slug,
      categorySlug: spec.categorySlug,
      displayOrder: spec.displayOrder,
      featured: spec.featured,
      fastingRequired: spec.fastingRequired,
      fastingHours: 'fastingHours' in spec ? spec.fastingHours : undefined,
      declaredMrpInr,
      sumComponentsInr,
      sellingPriceInr,
      mrpDiscrepancyInr: declaredMrpInr - sumComponentsInr,
      components,
    });
  }

  return {
    pinWorkbookPath,
    rateWorkbookPath,
    geoRecords,
    standaloneTests,
    packages,
    validationErrors: [...pinErrors, ...testErrors, ...packageErrors],
  };
}

async function runImport() {
  const parsed = parseExcelSources();
  if (parsed.validationErrors.length > 0) {
    throw new Error(`Validation failed:\n${parsed.validationErrors.join('\n')}`);
  }
  if (parsed.standaloneTests.length !== 37) {
    throw new Error(`Expected 37 standalone tests, got ${parsed.standaloneTests.length}`);
  }
  if (parsed.packages.length !== 5) {
    throw new Error(`Expected 5 official packages, got ${parsed.packages.length}`);
  }
  if (parsed.geoRecords.length !== 188) {
    throw new Error(`Expected 188 Uttarakhand PIN records, got ${parsed.geoRecords.length}`);
  }

  const uniqueDistricts = Array.from(new Set(parsed.geoRecords.map((g) => g.district))).sort();
  const uniqueCities = Array.from(
    new Set(parsed.geoRecords.map((g) => toSlug(`${g.state}-${g.city}`))),
  );

  const mrpDiscrepancies = parsed.packages
    .filter((p) => p.mrpDiscrepancyInr !== 0)
    .map((p) => ({
      package: p.name,
      declaredMrpInr: p.declaredMrpInr,
      sumComponentsInr: p.sumComponentsInr,
      diffInr: p.mrpDiscrepancyInr,
    }));

  if (isDryRun) {
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          sources: {
            rateList: parsed.rateWorkbookPath,
            pinList: parsed.pinWorkbookPath,
          },
          planned: {
            activeStates: ['Uttarakhand'],
            districtsCount: uniqueDistricts.length,
            districts: uniqueDistricts,
            citiesCount: uniqueCities.length,
            pinCodesCount: parsed.geoRecords.length,
            standaloneTestsCount: parsed.standaloneTests.length,
            internalPackageOnlyComponentsCount: Object.keys(INTERNAL_PACKAGE_COMPONENTS).length,
            packagesCount: parsed.packages.length,
            packages: parsed.packages.map((p) => ({
              name: p.name,
              mrpInr: p.declaredMrpInr,
              sellingPriceInr: p.sellingPriceInr,
              componentsCount: p.components.length,
              discountPercent: Math.round(
                ((p.declaredMrpInr - p.sellingPriceInr) / p.declaredMrpInr) * 100,
              ),
            })),
            mrpDiscrepancies,
          },
        },
        null,
        2,
      ),
    );
    return;
  }

  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI || env.MONGO_URI;
  if (!mongoUri) throw new Error('MONGODB_URI / MONGO_URI is not set in backend/.env');
  await mongoose.connect(mongoUri);

  const clinicalByCode = new Map(DISEASE_TEST_SPECS.map((t) => [t.code, t]));

  const executeWrites = async (session?: mongoose.ClientSession) => {
    const sOpt = session ? { session } : {};

    // 1. Operational States: Uttarakhand ACTIVE, all others PAUSED
    await StateModel.updateMany(
      { name: { $not: /^uttarakhand$/i } },
      { $set: { operationalStatus: 'PAUSED' } },
      sOpt,
    );
    await StateModel.findOneAndUpdate(
      { code: 'UK' },
      {
        $set: {
          name: 'Uttarakhand',
          code: 'UK',
          operationalStatus: 'ACTIVE',
          notes: 'Primary active franchise operational state',
        },
      },
      { upsert: true, ...sOpt },
    );

    // 2. Deactivate non-Uttarakhand cities and PINs without deleting history
    await CityModel.updateMany(
      { state: { $not: /^uttarakhand$/i } },
      { $set: { isActive: false, isPopular: false } },
      sOpt,
    );
    await ServiceAreaModel.updateMany(
      { state: { $not: /^uttarakhand$/i } },
      { $set: { isActive: false, isServiceable: false } },
      sOpt,
    );

    // 3. Upsert 188 Uttarakhand locations & PIN codes
    let cityOrder = 1;
    for (const g of parsed.geoRecords) {
      const citySlug = toSlug(`${g.state}-${g.city}`);
      const isPopular = POPULAR_UTTARAKHAND_CITIES.has(g.city.toLowerCase());
      const cityDoc = await CityModel.findOneAndUpdate(
        { slug: citySlug },
        {
          $set: {
            name: g.city,
            slug: citySlug,
            state: 'Uttarakhand',
            district: g.district,
            aliases: [g.district].filter(Boolean),
            landmarkName: g.district || g.city,
            landmarkIconKey: 'default',
            isPopular,
            isActive: true,
            displayOrder: isPopular ? cityOrder++ : 100,
          },
        },
        { upsert: true, new: true, ...sOpt },
      );

      await ServiceAreaModel.findOneAndUpdate(
        { pincode: g.pincode },
        {
          $set: {
            cityId: cityDoc?._id,
            citySlug,
            cityName: g.city,
            district: g.district,
            state: 'Uttarakhand',
            locality: g.area,
            areaName: g.area,
            pincode: g.pincode,
            isActive: true,
            homeCollectionAvailable: true,
            isServiceable: true,
          },
        },
        { upsert: true, ...sOpt },
      );
    }

    // 4. Upsert 37 standalone tests + 3 internal package-only components
    const activeTestCodes: string[] = [];
    const testIdByCode = new Map<string, mongoose.Types.ObjectId>();

    for (const t of parsed.standaloneTests) {
      activeTestCodes.push(t.code);
      const clinical = clinicalByCode.get(t.code);
      const existing = await TestModel.findOne({ code: t.code }).session(session ?? null).lean();
      const doc = await TestModel.findOneAndUpdate(
        { code: t.code },
        {
          $set: {
            code: t.code,
            name: t.name,
            slug: existing?.slug || t.slug,
            shortName: t.shortName,
            aliases: t.aliases,
            categorySlug: clinical?.diseaseCategorySlug || existing?.categorySlug || 'general-health',
            categorySlugs: clinical?.diseaseCategorySlug
              ? [clinical.diseaseCategorySlug]
              : existing?.categorySlugs?.length
                ? existing.categorySlugs
                : ['general-health'],
            testType: clinical?.testType || existing?.testType || 'INDIVIDUAL',
            shortDescription: clinical?.shortDescription ?? existing?.shortDescription ?? '',
            aboutTest: clinical?.aboutTest ?? existing?.aboutTest ?? '',
            clinicalPurpose: clinical?.clinicalPurpose ?? existing?.clinicalPurpose ?? '',
            indications: clinical?.indications ?? existing?.indications ?? [],
            whatItMeasures: clinical?.whatItMeasures ?? existing?.whatItMeasures ?? '',
            generalResultInformation:
              clinical?.generalResultInformation ?? existing?.generalResultInformation ?? '',
            limitations: clinical?.limitations ?? existing?.limitations ?? '',
            sampleType: clinical?.sampleType || existing?.sampleType || 'Requires Lab Review',
            parameterCount:
              clinical?.parameterGroups?.reduce((sum, g) => sum + g.parameters.length, 0) ||
              existing?.parameterCount ||
              1,
            parameterGroups: clinical?.parameterGroups ?? existing?.parameterGroups ?? [],
            fastingRequired: clinical?.fastingRequired ?? existing?.fastingRequired ?? false,
            fastingHours: clinical?.fastingHours ?? existing?.fastingHours,
            preparation:
              clinical?.preparation ??
              existing?.preparation ??
              'No special preparation required.',
            reportTurnaroundHours: existing?.reportTurnaroundHours ?? 24,
            homeCollectionAvailable: existing?.homeCollectionAvailable ?? true,
            labVisitAvailable: existing?.labVisitAvailable ?? true,
            mrpPaise: t.pricePaise,
            pricePaise: t.pricePaise,
            laboratoryName: CENTRAL_FRANCHISE_LAB_NAME,
            clinicalReviewed: Boolean(clinical) || Boolean(existing?.clinicalReviewed),
            contentReviewStatus: 'REVIEWED',
            isActive: true,
            isStandaloneBookable: true,
            businessModel: 'FRANCHISE',
            sourceImportRef: `RATE LIST.xlsx :: ${t.rawExcelName}`,
          },
        },
        { upsert: true, new: true, ...sOpt },
      );
      if (doc) testIdByCode.set(t.code, doc._id as mongoose.Types.ObjectId);
    }

    // Internal package-only components (e.g., Calcium, SGOT, Triglyceride)
    for (const [key, comp] of Object.entries(INTERNAL_PACKAGE_COMPONENTS)) {
      activeTestCodes.push(comp.code);
      const basicPkg = parsed.packages.find((p) => p.packageCode === 'PL-PKG-BAS');
      const matchedRate = basicPkg?.components.find((c) => c.rawLabel.toUpperCase() === key)?.rateInr ?? 120;
      const pricePaise = Math.round(matchedRate * 100);

      const doc = await TestModel.findOneAndUpdate(
        { code: comp.code },
        {
          $set: {
            code: comp.code,
            name: comp.name,
            slug: comp.slug,
            shortName: comp.shortName,
            aliases: comp.aliases,
            categorySlug: comp.categorySlug,
            categorySlugs: [comp.categorySlug],
            testType: 'INDIVIDUAL',
            sampleType: comp.sampleType,
            parameterCount: 1,
            fastingRequired: false,
            preparation: 'Internal package component.',
            reportTurnaroundHours: 24,
            mrpPaise: pricePaise,
            pricePaise,
            laboratoryName: CENTRAL_FRANCHISE_LAB_NAME,
            clinicalReviewed: true,
            contentReviewStatus: 'REVIEWED',
            isActive: true,
            isStandaloneBookable: false,
            businessModel: 'FRANCHISE',
            sourceImportRef: `RATE LIST.xlsx :: Package Component (${key})`,
          },
        },
        { upsert: true, new: true, ...sOpt },
      );
      if (doc) testIdByCode.set(comp.code, doc._id as mongoose.Types.ObjectId);
    }

    // Soft-deactivate obsolete / sync / demo / e2e tests
    const deactivatedTestsRes = await TestModel.updateMany(
      { code: { $nin: activeTestCodes }, isActive: true },
      { $set: { isActive: false, isStandaloneBookable: false } },
      sOpt,
    );

    // 5. Upsert 5 official packages & archive all others
    const allComponentDocs = await TestModel.find({
      code: { $in: activeTestCodes },
      isActive: true,
    })
      .session(session ?? null)
      .lean();
    const docById = new Map(allComponentDocs.map((d) => [String(d._id), d]));

    const activePackageSlugs: string[] = [];
    for (const p of parsed.packages) {
      activePackageSlugs.push(p.slug);
      const includedTestIds = p.components
        .map((c) => testIdByCode.get(c.resolvedCode))
        .filter((id): id is mongoose.Types.ObjectId => Boolean(id));
      const matchedDocs = includedTestIds
        .map((id) => docById.get(String(id)))
        .filter((d): d is NonNullable<typeof d> => Boolean(d));

      const comp = computePackageComposition(
        {
          name: p.name,
          includedTestNames: p.components.map((c) => c.rawLabel),
          includedTestIds,
          includedTestsConfig: includedTestIds.map((id, idx) => ({
            testId: id,
            displayOrder: idx + 1,
            isRequired: true,
            isActive: true,
            configurationVersion: 1,
          })),
        },
        matchedDocs,
      );

      await HealthPackageModel.findOneAndUpdate(
        { slug: p.slug },
        {
          $set: {
            packageCode: p.packageCode,
            name: p.name,
            shortName: p.name,
            slug: p.slug,
            categorySlug: p.categorySlug,
            businessModel: 'FRANCHISE',
            laboratoryName: CENTRAL_FRANCHISE_LAB_NAME,
            includedTestIds,
            includedTestsConfig: includedTestIds.map((id, idx) => ({
              testId: id,
              displayOrder: idx + 1,
              isRequired: true,
              isActive: true,
              configurationVersion: 1,
            })),
            includedTestNames: comp.includedTests.map((t) => t.name),
            testCount: comp.testCount || includedTestIds.length,
            parameterCount: Math.max(1, comp.uniqueParameterCount || includedTestIds.length),
            sampleTypes: comp.sampleTypes.length > 0 ? comp.sampleTypes : ['Blood'],
            mrpPaise: Math.round(p.declaredMrpInr * 100),
            pricePaise: Math.round(p.sellingPriceInr * 100),
            twoMemberPricePaise: undefined,
            memberPricingTiers: [],
            locationOfferings: [],
            fastingRequired: p.fastingRequired,
            fastingHours: p.fastingHours,
            featured: p.featured,
            displayOrder: p.displayOrder,
            publicationStatus: 'PUBLISHED',
            isActive: true,
          },
        },
        { upsert: true, ...sOpt },
      );
    }

    const deactivatedPkgsRes = await HealthPackageModel.updateMany(
      { slug: { $nin: activePackageSlugs }, isActive: true },
      { $set: { isActive: false, publicationStatus: 'ARCHIVED' } },
      sOpt,
    );

    // 6. Sync disease categories so only categories with active standalone tests stay visible
    for (const cat of DISEASE_CATEGORIES) {
      await HealthCategoryModel.findOneAndUpdate(
        { slug: cat.slug },
        {
          $set: {
            name: cat.name,
            slug: cat.slug,
            categoryType: 'DISEASE',
            shortDescription: cat.shortDescription,
            description: cat.description,
            illustrationKey: cat.illustrationKey,
            displayOrder: cat.displayOrder,
            isActive: true,
          },
        },
        { upsert: true, ...sOpt },
      );
    }

    await DiseaseCategoryTestMapModel.updateMany({}, { $set: { isActive: false } }, sOpt);
    const activeCatSlugsWithTests = new Set<string>();
    for (const t of parsed.standaloneTests) {
      const clinical = clinicalByCode.get(t.code);
      const testId = testIdByCode.get(t.code);
      if (!testId) continue;
      const slugs = [clinical?.diseaseCategorySlug || 'general-health'];
      for (const s of slugs) {
        const cat = await HealthCategoryModel.findOne({ slug: s }).session(session ?? null).lean();
        if (!cat) continue;
        activeCatSlugsWithTests.add(cat.slug);
        await DiseaseCategoryTestMapModel.updateOne(
          { categoryId: cat._id, testId },
          {
            $set: { categorySlug: cat.slug, isActive: true },
            $setOnInsert: { displayOrder: 10 },
          },
          { upsert: true, ...sOpt },
        );
      }
    }

    await HealthCategoryModel.updateMany(
      { categoryType: 'DISEASE', slug: { $nin: Array.from(activeCatSlugsWithTests) } },
      { $set: { isActive: false } },
      sOpt,
    );
    await HealthCategoryModel.updateMany(
      { categoryType: 'LIFE_STAGE', slug: { $ne: 'full-body-checkup' } },
      { $set: { isActive: false } },
      sOpt,
    );

    // 7. Franchise laboratories & PIN coverage audit (never create fictional labs)
    await LaboratoryModel.updateMany(
      { state: { $not: /^uttarakhand$/i } },
      { $set: { isActive: false } },
      sOpt,
    );

    const ukLabs = await LaboratoryModel.find({
      state: /^uttarakhand$/i,
      verificationStatus: 'APPROVED',
      name: { $not: /\(demo\)|test|e2e/i },
    })
      .session(session ?? null)
      .lean();

    const importedPinSet = new Set(parsed.geoRecords.map((g) => g.pincode));
    const coveredPins = new Set<string>();
    for (const lab of ukLabs) {
      const verifiedPins = (lab.pincodes ?? []).filter((pin) => importedPinSet.has(pin));
      for (const pin of verifiedPins) coveredPins.add(pin);
      await LaboratoryModel.updateOne(
        { _id: lab._id },
        {
          $set: {
            businessModel: 'FRANCHISE',
            isActive: true,
            commissionBps: 0,
            pincodes: verifiedPins,
          },
        },
        sOpt,
      );
    }

    const pendingCoveragePins = parsed.geoRecords
      .filter((g) => !coveredPins.has(g.pincode))
      .map((g) => `${g.pincode} (${g.city}, ${g.district})`);

    return {
      deactivatedObsoleteTests: deactivatedTestsRes.modifiedCount,
      archivedObsoletePackages: deactivatedPkgsRes.modifiedCount,
      activeFranchiseLabsCount: ukLabs.length,
      coveredPinsCount: coveredPins.size,
      pendingCoveragePinsCount: pendingCoveragePins.length,
      pendingCoverageSample: pendingCoveragePins.slice(0, 15),
    };
  };

  let writeStats: Awaited<ReturnType<typeof executeWrites>>;
  try {
    const session = await mongoose.startSession();
    try {
      let result!: Awaited<ReturnType<typeof executeWrites>>;
      await session.withTransaction(async () => {
        result = await executeWrites(session);
      });
      writeStats = result;
    } finally {
      await session.endSession();
    }
  } catch (txErr) {
    console.warn('Transaction unavailable on this MongoDB topology, falling back to atomic upserts:', txErr);
    writeStats = await executeWrites();
  }

  console.log(
    JSON.stringify(
      {
        dryRun: false,
        imported: {
          activeState: 'Uttarakhand',
          districtsCount: uniqueDistricts.length,
          pinCodesCount: parsed.geoRecords.length,
          standaloneTestsCount: parsed.standaloneTests.length,
          internalPackageComponentsCount: Object.keys(INTERNAL_PACKAGE_COMPONENTS).length,
          packagesCount: parsed.packages.length,
          mrpDiscrepancies,
          ...writeStats,
        },
      },
      null,
      2,
    ),
  );

  await mongoose.disconnect();
}

runImport().catch((err) => {
  console.error('Import failed:', err);
  process.exit(1);
});
