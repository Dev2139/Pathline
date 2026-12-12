import 'dotenv/config';
import mongoose from 'mongoose';
import { env } from '../config/env.js';

const SOURCE_URI = process.env.SOURCE_MONGO_URI || 'mongodb://localhost:27017/pathline_dev';
const TARGET_URI = env.MONGO_URI;

async function migrate(): Promise<void> {
  if (SOURCE_URI === TARGET_URI) {
    throw new Error('SOURCE_MONGO_URI and target MONGO_URI must be different');
  }

  const sourceConn = await mongoose.createConnection(SOURCE_URI).asPromise();
  const targetConn = await mongoose.createConnection(TARGET_URI).asPromise();

  try {
    const collections = await sourceConn.db!.listCollections().toArray();
    let totalDocs = 0;

    for (const colInfo of collections) {
      const name = colInfo.name;
      if (name.startsWith('system.')) continue;

      const sourceCol = sourceConn.db!.collection(name);
      const targetCol = targetConn.db!.collection(name);
      const docs = await sourceCol.find({}).toArray();

      if (docs.length === 0) {
        console.log(`${name}: 0 documents`);
        continue;
      }

      const ops = docs.map((doc) => ({
        replaceOne: {
          filter: { _id: doc._id },
          replacement: doc,
          upsert: true,
        },
      }));

      await targetCol.bulkWrite(ops, { ordered: false });
      totalDocs += docs.length;
      console.log(`${name}: migrated ${docs.length} documents`);
    }

    console.log(`Migration complete. Total documents synced: ${totalDocs}`);
  } finally {
    await sourceConn.close();
    await targetConn.close();
  }
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
