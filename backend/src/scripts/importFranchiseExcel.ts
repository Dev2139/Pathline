import 'dotenv/config';
import path from 'node:path';
import mongoose from 'mongoose';
import XLSX from 'xlsx';
import { env } from '../config/env.js';
import { CityModel, ServiceAreaModel } from '../models/Location.js';
import { LaboratoryModel } from '../models/Partner.js';
import { TestModel, HealthPackageModel } from '../models/Catalogue.js';

const isDryRun = process.argv.includes('--dry-run');

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function runImport() {
  const backendDir = process.cwd();
  const pinWorkbookPath = path.join(backendDir, 'Uttarakhand_PIN_Code_List.xlsx');
  const rateWorkbookPath = path.join(backendDir, 'RATE LIST.xlsx');

  const pinWb = XLSX.readFile(pinWorkbookPath);
  const pinSheet = pinWb.Sheets['Uttarakhand PINs'] ?? pinWb.Sheets[pinWb.SheetNames[0]!];
  if (!pinSheet) throw new Error('Uttarakhand PINs worksheet not found');

  const pinRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(pinSheet, { defval: '' });
  const geoRecords = pinRows
    .map((row) => ({
      state: String(row['State'] ?? 'Uttarakhand').trim(),
      district: String(row['District'] ?? '').trim(),
      city: String(row['City / Town'] ?? row['City'] ?? '').trim(),
      area: String(row['Area / Post Office'] ?? row['Area'] ?? '').trim(),
      pincode: String(row['PIN Code'] ?? row['Pincode'] ?? '').trim().padStart(6, '0'),
    }))
    .filter((r) => r.pincode.length === 6 && r.city.length > 0);

  const rateWb = XLSX.readFile(rateWorkbookPath);
  const rateSheet = rateWb.Sheets['Sheet1'] ?? rateWb.Sheets[rateWb.SheetNames[0]!];
  if (!rateSheet) throw new Error('RATE LIST Sheet1 not found');

  const tests: Array<{ code: string; name: string; slug: string; pricePaise: number }> = [];
  for (let row = 2; row <= 38; row++) {
    const nameCell = rateSheet[`A${row}`]?.v;
    const priceCell = rateSheet[`B${row}`]?.v;
    if (!nameCell || priceCell === undefined) continue;
    const name = String(nameCell).trim();
    const priceInr = Number(String(priceCell).replace(/[^0-9.]/g, ''));
    if (!name || Number.isNaN(priceInr)) continue;
    tests.push({
      code: `FR-T-${String(row - 1).padStart(3, '0')}`,
      name,
      slug: `franchise-${toSlug(name)}`,
      pricePaise: Math.round(priceInr * 100),
    });
  }

  const packages = [
    {
      name: 'Advance Health Package',
      slug: 'franchise-advance-health-package',
      mrpPaise: 422000,
      pricePaise: 204900,
      testsIncluded: ['LFT', 'TFT', 'KFT', 'Urine', 'Lipid Profile', 'CBC', 'Blood Glucose Fasting', 'Vitamin B12', 'Vitamin D'],
    },
    {
      name: 'Super Health Package',
      slug: 'franchise-super-health-package',
      mrpPaise: 289500,
      pricePaise: 154900,
      testsIncluded: ['LFT', 'KFT', 'HbA1c', 'Urine Routine', 'Lipid Profile', 'CBC', 'Blood Glucose Fasting', 'TSH'],
    },
    {
      name: 'Basic Health Package',
      slug: 'franchise-basic-health-package',
      mrpPaise: 135500,
      pricePaise: 74900,
      testsIncluded: ['Calcium', 'Cholesterol', 'Creatinine', 'SGOT', 'SGPT', 'TSH', 'Triglyceride', 'Random Blood Sugar'],
    },
    {
      name: 'Complete Health Profile',
      slug: 'franchise-complete-health-profile',
      mrpPaise: 562000,
      pricePaise: 279900,
      testsIncluded: ['LFT', 'TFT', 'Iron Studies', 'KFT', 'Urine Routine', 'HbA1c', 'Lipid Profile', 'CBC', 'RA', 'CRP', 'Blood Glucose Fasting', 'Vitamin B12', 'Vitamin D'],
    },
    {
      name: 'Health Profile 2.0',
      slug: 'franchise-health-profile-2-0',
      mrpPaise: 482000,
      pricePaise: 239900,
      testsIncluded: ['LFT', 'TFT', 'Iron Studies', 'KFT', 'HbA1c', 'Urine Routine', 'Lipid Profile', 'CBC', 'Blood Sugar Fasting', 'Vitamin B12', 'Vitamin D'],
    },
  ];

  console.log(
    JSON.stringify(
      {
        dryRun: isDryRun,
        geoRecordsCount: geoRecords.length,
        testsCount: tests.length,
        packagesCount: packages.length,
      },
      null,
      2,
    ),
  );

  if (isDryRun) return;

  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI || env.MONGO_URI;
  if (!mongoUri) throw new Error('MONGODB_URI / MONGO_URI is not set in backend/.env');
  await mongoose.connect(mongoUri);

  for (const g of geoRecords) {
    const citySlug = toSlug(`${g.state}-${g.city}`);
    const cityDoc = await CityModel.findOneAndUpdate(
      { slug: citySlug },
      {
        $set: {
          name: g.city,
          slug: citySlug,
          state: g.state,
          aliases: [g.district].filter(Boolean),
          landmarkName: g.district || g.city,
          landmarkIconKey: 'default',
          isPopular: false,
          isActive: true,
        },
      },
      { upsert: true, new: true },
    );
    await ServiceAreaModel.findOneAndUpdate(
      { pincode: g.pincode },
      {
        $set: {
          cityId: cityDoc?._id,
          citySlug,
          cityName: g.city,
          state: g.state,
          locality: g.area || g.city,
          areaName: g.area || g.city,
          pincode: g.pincode,
          isActive: true,
          homeCollectionAvailable: true,
          isServiceable: true,
        },
      },
      { upsert: true },
    );
  }

  for (const t of tests) {
    await TestModel.findOneAndUpdate(
      { code: t.code },
      {
        $set: {
          code: t.code,
          name: t.name,
          slug: t.slug,
          categorySlug: 'general-health',
          sampleType: 'Requires Lab Review',
          parameterCount: 1,
          fastingRequired: false,
          preparation: 'Clinical preparation details pending authorized laboratory review.',
          reportTurnaroundHours: 24,
          mrpPaise: t.pricePaise,
          pricePaise: t.pricePaise,
          laboratoryName: 'Pathline Franchise Network',
          clinicalReviewed: false,
          isActive: true,
          businessModel: 'FRANCHISE',
          sourceImportRef: 'RATE LIST.xlsx',
        },
      },
      { upsert: true },
    );
  }

  for (const p of packages) {
    await HealthPackageModel.findOneAndUpdate(
      { slug: p.slug },
      {
        $set: {
          name: p.name,
          slug: p.slug,
          categorySlug: 'full-body-checkup',
          parameterCount: p.testsIncluded.length,
          testCount: p.testsIncluded.length,
          includedTestNames: p.testsIncluded,
          mrpPaise: p.mrpPaise,
          pricePaise: p.pricePaise,
          laboratoryName: 'Pathline Franchise Network',
          isActive: true,
        },
      },
      { upsert: true },
    );
  }

  // Group 188 Uttarakhand PIN records by District and upsert Pathline Franchise Labs
  const districtMap = new Map<
    string,
    { cities: Set<string>; areas: Set<string>; pincodes: Set<string> }
  >();
  for (const g of geoRecords) {
    const key = g.district || g.city;
    if (!districtMap.has(key)) {
      districtMap.set(key, { cities: new Set(), areas: new Set(), pincodes: new Set() });
    }
    const entry = districtMap.get(key)!;
    entry.cities.add(g.city);
    if (g.area) entry.areas.add(g.area);
    entry.pincodes.add(g.pincode);
  }

  let labsUpserted = 0;
  for (const [district, info] of districtMap.entries()) {
    const isNainital = district.toLowerCase() === 'nainital';
    const primaryCity = isNainital ? 'Haldwani' : district;
    const slug = toSlug(`pathline-${primaryCity}-uttarakhand`);
    const name = isNainital
      ? 'Pathline Diagnostics — Haldwani (Nainital)'
      : `Pathline Diagnostics — ${district}`;
    const cityList = Array.from(info.cities).slice(0, 6).join(', ');
    const branchArea = isNainital
      ? `Doon Test House Building, Near Sushila Tiwari Hospital, Dahariya, Haldwani (${cityList})`
      : `${district} Service Hub (${cityList})`;

    await LaboratoryModel.findOneAndUpdate(
      { slug },
      {
        $set: {
          name,
          slug,
          state: 'Uttarakhand',
          city: primaryCity,
          branchArea,
          pincodes: Array.from(info.pincodes),
          accreditations: [],
          verificationStatus: 'APPROVED',
          isActive: true,
          reportTurnaroundHours: 24,
          commissionBps: 0,
          businessModel: 'FRANCHISE',
        },
      },
      { upsert: true },
    );
    labsUpserted++;
  }

  console.log(`Franchise Excel import completed successfully. District labs upserted: ${labsUpserted}`);
  await mongoose.disconnect();
}

runImport().catch((err) => {
  console.error('Import failed:', err);
  process.exit(1);
});
