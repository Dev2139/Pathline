import 'dotenv/config';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { AuditLogModel } from '../models/Governance.js';
import { BookingModel, MedicalReportModel } from '../models/Operations.js';
import { TransactionModel, SettlementModel } from '../models/Finance.js';
import { CustomerPaymentModel } from '../models/CustomerBooking.js';
import { VerificationProofModel } from '../models/VerificationProof.js';

// Production has autoIndex off. This only creates missing indexes; it never drops any.
await mongoose.connect(env.MONGO_URI, { autoIndex: false });
try {
  for (const model of [
    AuditLogModel,
    BookingModel,
    MedicalReportModel,
    TransactionModel,
    SettlementModel,
    CustomerPaymentModel,
    VerificationProofModel,
  ]) {
    try {
      await model.createIndexes();
      console.log(`ok      ${model.modelName}`);
    } catch (error) {
      process.exitCode = 1;
      console.error(`FAILED  ${model.modelName}: ${error instanceof Error ? error.message : error}`);
    }
  }
} finally {
  await mongoose.disconnect();
}
