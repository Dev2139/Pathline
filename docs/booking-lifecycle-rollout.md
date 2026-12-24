# Booking lifecycle rollout and verification

## Findings

The assignment routes operate on Booking._id. Sample.bookingId must match that ID and the booking number. CustomerOrder groups booking IDs. It has an aggregate status and separate payment fields. A dedicated assignment can skip the assignment queue and proceed with laboratory acceptance pending. Agent acceptance is tracked separately. The existing formal handover transaction already saved both the booking and specimen. No production evidence was available to show whether that transaction committed for the reported ID.

Previously the lab could record receipt for an in-transit home booking directly, OTP consumption could commit before the specimen write, and tracking could infer progress from a lone specimen or handover timestamp. A combined collection and transit operation omitted the collection transition. Customer responses included internal fields. Payment history entries that kept the same status could replace stage timestamps. These findings establish code defects, but the incident still requires a production trace.

## Release

1. Confirm that backend instances and staff and customer clients use the same environment and database. Verify the replica set supports transactions. Deploy the rebuilt lab portal, backend and customer client together. Existing optional fields need no mandatory schema migration. The first approved repair writes an audit snapshot in bookingReceiptCorrections. Restrict access to that collection as for medical records.
2. Use an authorized test customer, agent and lab. Verify the assigned booking number and ID on each request. Compare the admin, super admin and customer responses after each transition. Confirm only the intended lab and assigned agent can act. Do not log request bodies, patient details, OTPs, receiver names, signatures, headers or hashes.
3. For a dedicated collection check arrival, pickup verification, collection, transit, drop verification and signed custody. Drop verification must leave tracking in transit. Handover must show SAMPLE_RECEIVED with the specimen receipt time and the agent assignment count must decrement once. A lab visit uses the on-site receipt path. Lab acceptance starts processing. Testing completion is recorded on the report. Approval remains separate from publication. The project records delivery as availability at publication.
4. Verify the same state after reopening the browser, signing in again, switching devices, bringing a hidden tab back into focus and disconnecting the socket. Compare API response times and history with a sanitized server trace. Check report ownership, payment invariance and notification idempotency. Verify the controlled receiver settings and actual provider delivery receipts separately.

## Existing records

Use a secure shell with MONGO_URI set to the intended database. From the repository root run the read-only inspection with a booking ID. Omit the ID for a scan of active pre-receipt bookings.

```powershell
pnpm.cmd -C backend exec tsx src/scripts/reconcileReceipt.ts --dry-run <booking-id>
```

For a missing booking, verify the deployment, database, customer ID and order membership before attempting any repair. Compare the history, specimen custody events, verified challenge metadata, report status, actor and lab bindings and request IDs. A review result requires further investigation. Never use a message delivery record as evidence of handover.

Only after explicit approval and a protected backup, set PATHLINE_REPAIR_APPROVAL to the actual approval reference and replace --dry-run with --apply for one reviewed ID. There is no bulk write mode. The command checks evidence again in a transaction, archives the original booking and specimens, and preserves the receipt timestamp. It does not replay notifications, payments or staff counters. Repeat the dry run and verify the affected queues. Multi-specimen, rejected, ambiguous and later clinical records require separate review. To roll back a correction compare the archived record with the latest history and obtain approval before restoring any fields.

## Changed files

- `docs/booking-lifecycle-rollout.md`
- `backend/src/models/Operations.ts`
- `backend/src/modules/admin/admin.routes.ts`
- `backend/src/modules/agent/agent.routes.ts`
- `backend/src/modules/agent/agentClinical.routes.ts`
- `backend/src/modules/customer/cartOrder.routes.ts`
- `backend/src/modules/customer/customer.routes.ts`
- `backend/src/modules/laboratory/laboratory.routes.ts`
- `backend/src/modules/laboratory/laboratoryWorkspace.routes.ts`
- `backend/src/modules/laboratory/reportLifecycle.ts`
- `backend/src/services/customerTracking.ts`
- `backend/src/services/notificationService.ts`
- `backend/src/services/sms/OTPService.ts`
- `backend/src/sockets/realtime.ts`
- `backend/tests/bhashSmsAndOtp.test.ts`
- `backend/tests/connectedBooking.test.ts`
- `customer/src/App.tsx`
- `customer/src/pages/TrackBookingPage.tsx`
- `customer/src/pages/bookingProgress.test.ts`
- `customer/src/pages/bookingProgress.ts`
- `customer/src/services/marketplaceService.ts`
- `customer/src/types/marketplace.ts`
- `packages/lab-portal/src/LabPortalWorkspace.tsx`
- `packages/lab-portal/src/pages/LabBookingsPage.tsx`
- `packages/lab-portal/src/pages/LabSamplesPage.tsx`
- `packages/lab-portal/src/pages/LabWorklistPage.tsx`
- `packages/lab-portal/src/services/labApi.ts`
- `backend/src/scripts/reconcileReceipt.ts`
- `backend/src/services/bookingLifecycle.ts`
- `backend/src/services/reconcileReceipt.ts`
- `customer/src/pages/trackingRefresh.test.ts`
- `customer/src/pages/trackingRefresh.ts`
