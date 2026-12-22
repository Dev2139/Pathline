import { PricingRuleModel } from '../models/ControlTower.js';
import 'dotenv/config';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { ServiceAreaModel } from '../models/Location.js';
import { HealthPackageModel } from '../models/Catalogue.js';
await mongoose.connect(env.MONGO_URI, { autoIndex: false });
try {
  await HealthPackageModel.createIndexes();
  await PricingRuleModel.createIndexes();
  await ServiceAreaModel.createIndexes();
  const previous = (await ServiceAreaModel.collection.indexes()).find(
    (i) => i.name === 'cityId_1_pincode_1' && i.unique,
  );
  if (previous?.name) await ServiceAreaModel.collection.dropIndex(previous.name);
} finally {
  await mongoose.disconnect();
}
