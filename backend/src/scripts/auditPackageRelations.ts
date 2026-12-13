import 'dotenv/config';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { HealthPackageModel, TestModel } from '../models/Catalogue.js';

const isDryRun = process.argv.includes('--dry-run');

function aliases(name: string): string[] {
  const normalized = name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const aliasesByName: Record<string, string[]> = {
    lft: ['liver function test', 'liver function test lft'],
    kft: ['kidney function test', 'kidney function test kft'],
    cbc: ['complete blood count', 'complete blood count cbc'],
    tsh: ['thyroid stimulating hormone', 'thyroid profile', 'tft'],
  };
  return [normalized, ...(aliasesByName[normalized] ?? [])];
}

async function runAudit() {
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI || env.MONGO_URI;
  await mongoose.connect(mongoUri);

  const packages = await HealthPackageModel.find().lean();
  const tests = await TestModel.find({ isActive: true }).lean();
  const summary = {
    packagesAudited: packages.length,
    relationshipsRepaired: 0,
    parameterMappingsRepaired: 0,
    duplicateRecordsDetected: 0,
    missingRelationships: 0,
    packagesSuccessfullyValidated: 0,
    recordsRequiringManualReview: [] as string[],
  };

  for (const pkg of packages) {
    const legacyNames = ((pkg as unknown as { includedTestNames?: string[] }).includedTestNames ?? []);
    const uniqueNames = [...new Set(legacyNames.map((name) => name.trim()).filter(Boolean))];
    const matchedIds: mongoose.Types.ObjectId[] = [];

    for (const name of uniqueNames) {
      const candidates = aliases(name);
      const matched = tests.find((test) => {
        const testName = test.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        return candidates.some((candidate) => candidate === testName || test.slug.includes(candidate.replace(/ /g, '-')));
      });
      if (matched) matchedIds.push(matched._id);
    }

    const parameterCount = matchedIds.length
      ? tests.filter((test) => matchedIds.some((id) => String(id) === String(test._id))).reduce((total, test) => {
          const parameters = test.parameters ?? [];
          return total + (parameters.filter((parameter) => parameter.isActive).length || test.parameterCount || 0);
        }, 0)
      : pkg.parameterCount;

    if (uniqueNames.length > 0 && matchedIds.length === 0) summary.missingRelationships += 1;
    if (uniqueNames.length > 0 && matchedIds.length < uniqueNames.length) {
      summary.recordsRequiringManualReview.push(String(pkg._id));
    } else if (uniqueNames.length > 0) {
      summary.packagesSuccessfullyValidated += 1;
    }

    if (!isDryRun) {
      const update: Record<string, unknown> = {
        includedTestIds: matchedIds,
        testCount: matchedIds.length,
      };
      if (matchedIds.length > 0) update.parameterCount = parameterCount;
      if (matchedIds.length !== uniqueNames.length) {
        update.publicationStatus = 'PENDING_REVIEW';
        update.medicalReviewStatus = 'PENDING';
      }
      await HealthPackageModel.updateOne({ _id: pkg._id }, { $set: update });
      summary.relationshipsRepaired += matchedIds.length;
    }
  }

  console.log(JSON.stringify({ dryRun: isDryRun, ...summary }, null, 2));
  await mongoose.disconnect();
}

runAudit().catch((error) => {
  console.error(error);
  process.exit(1);
});
