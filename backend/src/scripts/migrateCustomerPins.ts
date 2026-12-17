import mongoose from 'mongoose';
import { CustomerAccountModel } from '../models/CustomerBooking.js';
import {
  encryptCollectionPin,
  generateCollectionPin,
  collectionPinVerifier,
} from '../utils/collectionPin.js';
import { env } from '../config/env.js';

/**
 * Backfill a permanent 4-digit Customer Collection PIN for any customer account
 * that does not already have one.
 *
 * Run: npx tsx src/scripts/migrateCustomerPins.ts
 */
async function main() {
  await mongoose.connect(env.MONGO_URI);
  const cursor = CustomerAccountModel.find({
    $or: [
      { collectionPinVerifier: { $exists: false } },
      { collectionPinVerifier: null },
    ],
  }).cursor();

  let count = 0;
  for await (const customer of cursor) {
    const pin = generateCollectionPin();
    customer.collectionPinCiphertext = encryptCollectionPin(pin);
    customer.collectionPinVerifier = collectionPinVerifier(pin);
    customer.collectionPinUpdatedAt = new Date();
    await customer.save();
    count += 1;
  }

  console.log(`Assigned collection PINs to ${count} customer accounts.`);
  await mongoose.disconnect();
}

void main().catch((err) => {
  console.error(err);
  process.exit(1);
});
