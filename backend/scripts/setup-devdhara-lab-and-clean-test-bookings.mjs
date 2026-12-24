import 'dotenv/config';
import mongoose from 'mongoose';

/**
 * Idempotent database setup script:
 * 1. Adds/updates "Devdhara Labs" partner laboratory with:
 *    - Support Contact: 0123456789
 *    - Contact Person: Dev Patel (Lab Manager)
 *    - Contact & Sample Drop OTP Mobile: +91 6354236105
 * 2. Previews or deletes non-"Devdhara Technologies" static/E2E bookings.
 *
 * Usage:
 *   MONGO_URI="<your-atlas-uri>" node backend/scripts/setup-devdhara-lab-and-clean-test-bookings.mjs
 *   MONGO_URI="<your-atlas-uri>" node backend/scripts/setup-devdhara-lab-and-clean-test-bookings.mjs --confirm-delete
 */

const uri = process.env.MONGO_URI;
if (!uri) {
  console.error('Error: MONGO_URI environment variable is required.');
  process.exit(1);
}

const confirmDelete = process.argv.includes('--confirm-delete');

await mongoose.connect(uri);
const db = mongoose.connection.db;

try {
  // 1. Upsert Devdhara Labs
  const labsCol = db.collection('laboratories');
  const now = new Date();
  const labResult = await labsCol.updateOne(
    { slug: 'devdhara-labs' },
    {
      $set: {
        name: 'Devdhara Labs',
        brandName: 'Devdhara Labs',
        slug: 'devdhara-labs',
        laboratoryCode: 'PL-GJ-DEV01',
        laboratoryType: 'Franchise Diagnostic Centre',
        businessModel: 'FRANCHISE',
        verificationStatus: 'APPROVED',
        isActive: true,
        contactPhone: '0123456789',
        contactPersonName: 'Dev Patel',
        contactPersonDesignation: 'Lab Manager',
        contactPersonMobile: '+91 6354236105',
        updatedAt: now,
      },
      $setOnInsert: {
        state: 'Gujarat',
        city: 'Ahmedabad',
        branchArea: 'Devdhara Central Branch',
        pincodes: [],
        accreditations: [],
        accreditationStatus: 'PENDING_VERIFICATION',
        reportTurnaroundHours: 24,
        commissionBps: 1500,
        createdAt: now,
      },
    },
    { upsert: true },
  );
  console.log(
    `Devdhara Labs upserted (matched=${labResult.matchedCount}, modified=${labResult.modifiedCount}, upsertedId=${labResult.upsertedId ?? 'existing'})`,
  );

  // 2. Clean bookings other than "Devdhara Technologies"
  const bookingsCol = db.collection('bookings');
  const keepFilter = {
    $or: [
      { customerName: /^Devdhara Technologies$/i },
      { patientName: /Devdhara Technologies/i },
    ],
  };
  const removeFilter = { $nor: keepFilter.$or };

  const [keepCount, removeCount] = await Promise.all([
    bookingsCol.countDocuments(keepFilter),
    bookingsCol.countDocuments(removeFilter),
  ]);

  console.log(`Bookings to keep (Devdhara Technologies): ${keepCount}`);
  console.log(`Other/static bookings found: ${removeCount}`);

  if (confirmDelete && removeCount > 0) {
    const ids = (await bookingsCol.find(removeFilter, { projection: { _id: 1 } }).toArray()).map(
      (b) => b._id,
    );
    const delRes = await bookingsCol.deleteMany({ _id: { $in: ids } });
    await db.collection('samples').deleteMany({ bookingId: { $in: ids } });
    await db.collection('bookingpatients').deleteMany({ bookingId: { $in: ids } });
    console.log(`Deleted ${delRes.deletedCount} non-Devdhara bookings and linked samples/patients.`);
  } else if (removeCount > 0) {
    console.log('Dry run only. Re-run with --confirm-delete to remove those bookings.');
  }
} finally {
  await mongoose.disconnect();
}
