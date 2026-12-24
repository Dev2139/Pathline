import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { BookingModel } from '../models/Operations.js';
import { reconcileReceipt } from '../services/reconcileReceipt.js';

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const id = args.find((x) => /^[a-f0-9]{24}$/i.test(x));
  const approval = process.env.PATHLINE_REPAIR_APPROVAL?.trim();
  if (apply && (!id || !approval))
    throw Error('Apply requires one booking ID and an approval reference');
  if (
    args.some((a) => a !== id && !['--apply', '--dry-run'].includes(a)) ||
    (apply && args.includes('--dry-run'))
  )
    throw Error('Invalid arguments');
  await mongoose.connect(env.MONGO_URI, { autoIndex: false, autoCreate: false });
  if (id) console.log(JSON.stringify(await reconcileReceipt(id, apply ? approval : undefined)));
  else
    for await (const booking of BookingModel.find({
      status: {
        $in: [
          'CONFIRMED',
          'AGENT_ASSIGNMENT_PENDING',
          'AGENT_ASSIGNED',
          'AGENT_EN_ROUTE',
          'AGENT_ARRIVED',
          'PATIENT_VERIFIED',
          'SAMPLE_COLLECTED',
          'SAMPLE_IN_TRANSIT',
        ],
      },
    })
      .select('_id')
      .lean()
      .cursor()) {
      console.log(JSON.stringify(await reconcileReceipt(String(booking._id))));
    }
}
main()
  .catch(() => {
    console.error('Receipt reconciliation failed. Check database access, booking ID and approval.');
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
