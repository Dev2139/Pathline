# Controlled database reset and testing

## Phase 1 â€” inspection

Baseline ffd7ff2. Existing pnpm monorepo, Vite customer application and workspace portals, Express backend, Mongoose models, JWT and MFA. Local backend/.env does not supply MONGO_URI or NODE_ENV. The development default asks for rs0 but 127.0.0.1:27017 is standalone. The user selected pathline_dev for inspection only. No remote deployment was inspected. Do not modify the shared MongoDB server topology.

User.phone is sparse and unique in the current schema. The legacy local users collection only has unique email and a portal/status index besides _id. CustomerAccount and CollectionAgent separately require unique phone. Retain those constraints. Role definitions, audit history, credentials, configuration and catalogue dependencies must remain protected.

There are legacy references by booking number, laboratory name, agent name, city ID and category slug. Of 27 bookings only three have a literal booking key in the current seed and a demo patient marker. Other records may be genuine. No deletion approval. No SMS or payments.

## Phase 2 — backup and dependencies

Windows CurrentUser DPAPI archive outside OneDrive at C:\Users\Dev\AppData\Local\Pathline\backups\8b82b3bf473fbfb93931786083d6a8f79fbdd9343bc63942fb41d73ebcfd0d85.dpapi. The sibling .verified file records the digest. The 27-collection, 242-document database restored into a separate MongoDB 8 instance. Raw BSON, collection options and secondary indexes matched the stable source fingerprint. Temporary restore copies removed. This covers the local application database, not server-wide users or external files.

## Phases 3–4 — controlled cleanup

Run node backend/scripts/controlled-reset.mjs from root for read-only inventory. backend/scripts/local-snapshot.mjs requires a fresh, private disposable local MongoDB port for restore testing. The separate --execute path requires NODE_ENV=development, a verified exact snapshot, PATHLINE_RESET_APPROVAL equal to the explicitly approved plan digest and PATHLINE_WRITES_PAUSED=yes during exclusive maintenance. It only recognizes development reviews and exact test application fixtures. Rehearsal removed 20 from the temporary copy and a repeat reported already applied. The standalone server lacks atomic multi-document transactions. The script journals one intent, checks exact documents during removal, rechecks all preserved BSON and records completion. An interrupted operation requires inspection before retry.

User approved ONLY 10 customerreviews and 10 partnerapplications and one audit entry under plan 9bfae574769ec985a45a1884ae1791a61316b2dce129952630617c1bd9cbce2b. Executed and verified. customerreviews 10 ? 0, partnerapplications 10 ? 0, auditlogs 98 ? 99, all other counts unchanged. New total 223. Current counts follow. No additional deletion is authorized.

The user classified all 27 paid bookings as tests for review only. Linked by exact booking number and booking ID where present are 12 samples, 12 reports, one sandbox transaction, one ticket and one escalation. No orphans among these. One settlement, one reward ledger and one area request are not directly linked. Preserve these separately along with all users, all four collection agents and all audit history. No new accounts created. No operational writes beyond the approved scope.

Of 22 package test-name strings, 19 lack an exact matching test name. No active state documents or explicit franchise business models exist. Both area PINs refer to Ahmedabad. No lab has an explicit user laboratoryId mapping. There is one legacy lab signatory. Existing Super Admin conflicts with the current single-active-super-admin constraint. Do not force index creation, assign lab access based solely on names, substitute prices or waive KYC.

```text
+-----------------------------------------------------------------------------+
¦ (index) ¦ name                      ¦ before ¦ proposed ¦ retained ¦ review ¦
+---------+---------------------------+--------+----------+----------+--------¦
¦ 0       ¦ 'auditlogs'               ¦ 99     ¦ 0        ¦ 99       ¦ 0      ¦
¦ 1       ¦ 'bookings'                ¦ 27     ¦ 0        ¦ 27       ¦ 27     ¦
¦ 2       ¦ 'callbackrequests'        ¦ 0      ¦ 0        ¦ 0        ¦ 0      ¦
¦ 3       ¦ 'cities'                  ¦ 6      ¦ 0        ¦ 6        ¦ 0      ¦
¦ 4       ¦ 'collectionagents'        ¦ 4      ¦ 0        ¦ 4        ¦ 4      ¦
¦ 5       ¦ 'coupons'                 ¦ 1      ¦ 0        ¦ 1        ¦ 0      ¦
¦ 6       ¦ 'customerreviews'         ¦ 0      ¦ 0        ¦ 0        ¦ 0      ¦
¦ 7       ¦ 'escalations'             ¦ 1      ¦ 0        ¦ 1        ¦ 1      ¦
¦ 8       ¦ 'featureflags'            ¦ 3      ¦ 0        ¦ 3        ¦ 0      ¦
¦ 9       ¦ 'healthcategories'        ¦ 13     ¦ 0        ¦ 13       ¦ 0      ¦
¦ 10      ¦ 'healthpackages'          ¦ 4      ¦ 0        ¦ 4        ¦ 0      ¦
¦ 11      ¦ 'laboratories'            ¦ 4      ¦ 0        ¦ 4        ¦ 0      ¦
¦ 12      ¦ 'medicalreports'          ¦ 12     ¦ 0        ¦ 12       ¦ 12     ¦
¦ 13      ¦ 'partnerapplications'     ¦ 0      ¦ 0        ¦ 0        ¦ 0      ¦
¦ 14      ¦ 'phleboarearequests'      ¦ 1      ¦ 0        ¦ 1        ¦ 1      ¦
¦ 15      ¦ 'platformsettings'        ¦ 2      ¦ 0        ¦ 2        ¦ 0      ¦
¦ 16      ¦ 'pricingrules'            ¦ 1      ¦ 0        ¦ 1        ¦ 0      ¦
¦ 17      ¦ 'rewardledgers'           ¦ 1      ¦ 0        ¦ 1        ¦ 1      ¦
¦ 18      ¦ 'roles'                   ¦ 5      ¦ 0        ¦ 5        ¦ 0      ¦
¦ 19      ¦ 'samples'                 ¦ 12     ¦ 0        ¦ 12       ¦ 12     ¦
¦ 20      ¦ 'serviceareas'            ¦ 2      ¦ 0        ¦ 2        ¦ 0      ¦
¦ 21      ¦ 'settlements'             ¦ 1      ¦ 0        ¦ 1        ¦ 1      ¦
¦ 22      ¦ 'supporttickets'          ¦ 1      ¦ 0        ¦ 1        ¦ 1      ¦
¦ 23      ¦ 'tests'                   ¦ 15     ¦ 0        ¦ 15       ¦ 0      ¦
¦ 24      ¦ 'transactions'            ¦ 1      ¦ 0        ¦ 1        ¦ 1      ¦
¦ 25      ¦ 'troubleshootingarticles' ¦ 1      ¦ 0        ¦ 1        ¦ 0      ¦
¦ 26      ¦ 'users'                   ¦ 6      ¦ 0        ¦ 6        ¦ 6      ¦
+-----------------------------------------------------------------------------+
{
  orphanBookingRefs: 0,
  missingCity: 0,
  missingLabName: 0,
  missingCategory: 0,
  unmatchedPackageNames: 19,
  noLinkedLabUser: 4,
  distinctAreaPins: 2,
  paidUnmarked: 27
} snapshot 51b94a1dfea315f62d1a1b75f448365de2cb4e3ab83a47a81040f375c64ae7ea approval digest 06d56020f662b0509ce6d5091ae627e83e2987489658a2d0cd33e882c456b78d
```

## Phase 5 — account initialization held on the target

No named accounts were added and no existing credentials, MFA settings or laboratory identities were changed. The approval excludes user mutations. Existing active Super Admin, missing lab identity links and standalone topology require an explicit migration decision. The source dataset cannot safely host a second active Super Admin or an unverified test collector. Do not enable replica set mode on the shared local server as a side effect of this work.

The offline utility backend/src/scripts/controlledAccounts.ts accepts only a dedicated loopback pathline_test_<digits> database on rsTest with NODE_ENV=test, PATHLINE_CONTROLLED_TEST=1, SMS_ENABLED=false, OTP_TEST_MODE=false and no Vercel runtime. A valid active state, home collection area and approved franchise branch for the selected PIN must already exist. Supply PATHLINE_TEST_IDENTITIES through a secret manager as JSON with customer, agent, admin and superAdmin objects containing name and email, separate Base32 TOTP enrollment secrets in the staff totp fields, and top-level phone and pin strings. Inject PATHLINE_TEST_PASSWORD separately at execution. Never check these inputs into source control. Run pnpm --dir backend exec tsx src/scripts/controlledAccounts.ts for preview. Only --execute creates the four linked identities and audit record in a separate isolated environment. It does not migrate a legacy server. Reruns check links without updating passwords or removing activity.

Only the customer owns the login number. The agent has a contact in CollectionAgent, and private testContactPhone metadata is excluded from default user queries. Staff authenticate with email and separate TOTP. The canonical roles are PATIENT, COLLECTION_AGENT, REGIONAL_ADMIN and SUPER_ADMIN. The controlledTestOnly flag is honored only in the isolated tenant for manual assignment and self-claim. KYC remains false and qualification is empty. Automated professional dispatch still requires verification. Wallet balances are derived by getAgentWalletSummary from earnings and payouts, without a synthetic wallet or credit. Never promote test databases or accounts into production.

## Phase 6 — lab OTP

Existing private local settings already enable the shared test receiver for all labs and the configured mobile matches the authorized number. With SMS disabled, the actual OTPService recipient resolver selected the test route for 4/4 preserved lab IDs using internal test contexts. Zero active dedicated production desks. No real receiver, contact, lab details or DLT IDs changed. All eight string IDs in SMSTemplateRegistry match. The local runtime has no configured BHASH credentials or HTTPS SMS endpoint. No provider submission, balance check, handset delivery or DLR confirmation. The local override lacks expiry. Turn it off outside controlled tests and use LAB_DROP_OTP_TEST_UNTIL for bounded test windows. Do not enable broad routing on production.

## Phases 7–8 — runtime data

Removed the unconditional empty notification response in marketplaceService. GET /api/v1/notifications now checks customer identity, linked account and portal, excluding ambiguous broadcasts. Added GET /api/v1/customer/account-summary across full history and paginated /api/v1/customer/payment-history with scoped projection. Updated AccountPages for actual active, completed, cancelled, pending and released counts, real payment attempts, private notifications, retry and empty states. Development reviews are excluded from public results. Production, staging and serverless configuration now disables simulated online payment success. Real online payment integration is not verified. Confirm an authorized payment method before deployment.

Updated CollectionAgentPortal, agent.routes and lab-portal/LabPortalWorkspace for scoped loading and failure behavior. Agent charts group real earnings in IST without the old 365-row lifetime limit. Updated admin-portal AdminDashboardPage and AdminOperationsPages, their services and admin.routes for scoped counts, retries, empty lists, live lab selection and explicit pricing. Updated SuperAdminDashboardPage, superAdminMetricsService and Super Admin routes for all-region inventory, distinct PINs, recorded commissions, unpaid earnings and settlement amounts instead of fixed percentages or flat fees. Counts are live and include retained historical activity. Dashboard totals are operational indicators and do not constitute financial reconciliation. Some older views and integrations still need individual validation.

## Reinspection and fresh recovery point

Earlier entries describe prior workspace activity. No previous approval carries forward. Current inspection only targeted standalone 127.0.0.1:27017/pathline_dev. Phase 2 verified the current 27 collections and 223 documents by restoring to a temporary local MongoDB instance, comparing BSON, options and indexes and checking the source again. Windows CurrentUser archive at C:\Users\Dev\AppData\Local\Pathline\backups\51b94a1dfea315f62d1a1b75f448365de2cb4e3ab83a47a81040f375c64ae7ea.dpapi. Keep the sibling verification file. The archive contains application data only.

Phase 3 dry run proposed zero removals and zero creations. All counts in the earlier post-cleanup inventory remain unchanged. Hold 27 unmarked paid bookings, 12 samples, 12 medical reports, one transaction, one settlement, one reward ledger, one escalation, one ticket, one area request, four agents and six users for provenance and retention review. No destructive approval requested for an empty plan. Phases 4-6 remain blocked on classification, verified geographic and franchise configuration, lab account ownership and isolated tenant setup. No account, contact, transaction or audit changes to source.

Phases 7-8 added a Super Admin receiver warning using dedicated desk status, linked active staff and laboratory contacts. The response contains affected names only. Test overrides do not mask operational configuration issues. Existing dashboard edits listed above predate this pass.

Phase 9 initial isolated run found local receiver settings interfering with connected booking and BHASH assertions and missing seeded identities in the legacy lifecycle suite. Connected booking now isolates the routing flag. Rechecking with explicit offline settings.

### Current before and after inventory

Each count applies both before and after this pass. Removed 0 from every collection. The second dry run returned the same snapshot digest.

| Documents each | Collections |
| --- | --- |
| 99 | auditlogs |
| 27 | bookings |
| 15 | tests |
| 13 | healthcategories |
| 12 | samples, medicalreports |
| 6 | cities, users |
| 4 | collectionagents, healthpackages, laboratories |
| 3 | featureflags |
| 2 | platformsettings, serviceareas (two distinct PIN codes) |
| 1 | coupons, escalations, phleboarearequests, pricingrules, rewardledgers, settlements, supporttickets, transactions, troubleshootingarticles |
| 5 | roles |
| 0 | callbackrequests, customerreviews, partnerapplications |

### Regression evidence and release decision

TypeScript passed in backend, customer, admin-portal and lab-portal. CheckoutPage now limits the simulated online option to development builds. BHASH tests isolate the test routing flag. Isolated rsTest rerun passed controlledAccounts (4), connectedBooking (13), otpSafety (6), seeded e2eLifecycle (2) and BHASH, receiver and publishing suites (20 with one browser case separately gated). Standalone repeat of the 10 BHASH tests passed. These cover fixture sign-in, MFA and shared contact separation, wallet calculations, regional filtering, booking and report operations, OTP binding, templates and governance. No live provider, real handset, clinical output, gateway payment or payout verified. No full cross-portal refresh or every-widget certification.

Phase 10 remains on hold. Before deployment reconcile the 19 package references and four laboratory account mappings with the business owner. Confirm the target replica set, authorized state and franchise coverage, scoped lab users, separate staff MFA enrollments and secure configuration. Keep test eligibility and simulated payments off in production. Review all local changes together and run the portal builds and staging acceptance tests before release.

Rollback requires no source data changes now. For recovery, use the original Windows account and local-snapshot.mjs verified(digest) to validate and decrypt the archive. Restore only to an empty isolated instance using the collection, index and BSON restore procedure in main. Compare capture hashes and reconcile subsequent writes before separately authorizing any cutover. Restore the previous application release independently. Never overwrite the source with a rehearsal database.
Browser follow-up passed all 8 superPublishing cases including headless Chrome at seven widths. Total across the seven selected suites is 46 distinct passing cases, counting reruns once.
