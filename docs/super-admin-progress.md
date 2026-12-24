# Super Admin implementation ledger

## Working tree handoff, 25 December 2026

The original phase notes below predate this pass. The working tree already contained changes for phases 1–5, untracked source files, tests and two catalogue backups. Preserve them. This pass extended the live workspace and tested selected flows locally. No deployment, production migration, real notifications or financial actions were performed.

### Phase 6 work

- Compliance now shows effective versions by audience, explicit acknowledgement counts, review dates and upcoming expirations. Selecting a version filters its historical evidence. Counts do not represent a completion percentage. There is no verified denominator of eligible accounts.
- Media stores optional width and height for newly uploaded images. Server checks the signature, dimensions (8192 per side and 25 megapixels), byte limit and PDF end marker. This is not a malware scanner. Published media stays protected from archival.
- Bookings and payments expose drill-down trends for up to 31 matching days by creation time in Asia/Kolkata. Successful payments, commissions and refunds use transaction records in paise. Gross excludes refunded transactions. These are operational totals, not a reconciled accounting statement.
- Fixed unavailable package quotes by respecting active, effective city and lab restrictions in the shared offering resolver. Cart selection no longer falls back to a lab excluded by the item or PIN. The handover fixture explicitly provisions its own lab receiver and checks the mocked provider destination. The sync test removes only its own temporary catalogue item.

### Files and integration

This pass changed backend/package.json, customer/package.json, pnpm-lock.yaml, backend/src/models/Content.ts, backend/src/modules/cms/resources.ts, backend/src/modules/superAdmin/oversight.ts, backend/src/utils/catalogHelpers.ts, backend/src/modules/customer/cartOrder.routes.ts, backend/tests/{superPublishing,e2eLifecycle,sync}.test.ts, customer/src/features/admin/{Studio,Oversight}.tsx, customer/scripts/check-super-layout.mjs and this ledger. The browser driver is a test-only dependency. The server uses image-size.

The earlier working tree also integrates backend/src/app.ts, config/env.ts, modules/cms/{cms.routes,publication}.ts, agent, customer and laboratory routes, superAdmin and ERP routes, SMS provider and drop context, CMS sanitization, catalogue and receiver fixtures. Customer integration uses App, MainLayout, AuthPage, BrandMark, HomePage, RoleWorkspacePortal, Published.tsx, studio.css, authStore tests and admin-portal exports and formatters. Include untracked source files when packaging. Exclude local database backups.

### API and permissions

All paths below are relative to /api/v1. Existing portal middleware, MongoDB connection and API client remain in use.

- GET /content/published, /content/pages/:slug, /content/policies/:slug and /content/media/:id select released customer content. The effective snapshot is chosen before applying expiry. Client refresh uses catalog:updated and 30-second polling.
- GET and POST /content/agreements/{customer,lab,agent,admin} use the matching signed-in identity. Files use /files/:id below each audience. GET /content/review and POST /content/review/:id require an active admin with explicit legal.approve. Publication needs a different reviewer from the author. Restoring creates a draft. The record of explicit acceptance includes role, version, digest, method and date.
- Super Admin CMS requires settings.manage. GET/POST /super-admin/cms/content, GET/PATCH /content/:id under that CMS prefix, GET /content/:id/versions and POST submit, approve, publish, archive or restore under the document. Publishing and archive require cms.publish. Approval requires legal.approve. GET/POST /super-admin/cms/media and GET/DELETE /super-admin/cms/media/:id manage assets. DELETE archives and requires publishing rights.
- GET /super-admin/cms/compliance?audience=LAB and /super-admin/cms/acceptances?version=<id> additionally require audit.read.
- GET /super-admin/oversight/:view uses bookings.read for bookings, samples and reports, settings.manage for receivers, settings.read for SMS/OTP, finance.view for payments, settlements, earnings, payouts and rules. POST /super-admin/oversight/receivers/:id requires settings.manage. POST /super-admin/oversight/reconcile/:id previews receipt evidence. Applying requires bookings.reconcile and an approval reference.

### Verification and reproduction

Use an isolated loopback MongoDB replica set and NODE_ENV=test. Disable dotenv loading, external SMS, payment and delivery credentials. Use unique pathline_test_<digits> database names and never reuse a production or development database. Run Vitest from backend with file parallelism disabled as in the existing config.

1. Seed MONGO_URI with the test seed script and set PATHLINE_TEST_MONGO to a **different empty database**. Run vitest run --exclude tests/packageCatalogue.test.ts --exclude tests/diseaseCatalogue.test.ts --exclude tests/sync.test.ts. The final run passed 121 tests across 24 files with one gated skip. Run tests/serverless.test.ts separately with both URIs pointing to the same temporary database without a query string. Both tests passed, including the cold start.
2. On another new local database set MONGODB_URI and MONGO_URI identically, disable TEST_UNIVERSAL_AREA_AVAILABILITY, then run seed, importFranchiseExcel.ts, seedPackageDetailsCatalogue.ts and seedDiseaseCatalogue.ts --skip-url-check with tsx. Run the three excluded files. All nine passed. Earlier combined runs hit fixture collisions, missing workbook data, missing receiving staff and the package restriction bug. Reusing dirty data produced extra catalogue items. Do not sum repeated runs or treat this as a single clean all-in-one run.
3. Set PATHLINE_BROWSER=1 and use a fresh PATHLINE_TEST_MONGO with replicaSet=rsTest for tests/superPublishing.test.ts. Chrome must be installed. Run the entire file in sequence. Fixtures are inserted in a separate database. A local Vite proxy targets a loopback-only Express server. External browser requests are blocked. The session comes from a fixture JWT, so this does not exercise manual MFA entry. The layout check covers login, homepage, privacy, monitor, ledger, compliance, media and hero editor at 360, 390, 768, 1024, 1280, 1440 and 1920 px. It measures document overflow, not every visual or accessibility defect.
4. Backend and customer type checks passed. The customer Vitest run passed 49 tests. Backend tests cover identity, catalogue, booking and report flows, gateway fixtures, partner workflows, masked ledger projections, authorization, SMS templates, receiver binding, agreement revisions, SOPs, acceptance counts, scheduling, media and audit events. No live provider delivery, settlement or payout was attempted.

The final browser-enabled run passed all eight cases in superPublishing.test.ts. Chrome found no document-level overflow in 56 route/width checks. An authenticated fixture edited the hero title, saved a draft, opened comparison and confirmed publication. A fresh anonymous browser saw that revision. The privacy fixture used API submission, independent review and publication followed by browser rendering. Lab acceptance and agent SOP acknowledgement were exercised through HTTP. The separate connected booking suite checked collection, handover, report release and owner-only access. No human legal review or real consent was implied by test fixtures.

### Deployment and rollback

This is a local implementation. Before release, install with pnpm install --frozen-lockfile and build backend and customer using their existing build scripts in clean CI. Check serverless packaging and payload limits. Deploy a compatible API before the customer build to staging using the existing separate Vercel configurations. Keep MONGO_URI and all JWT, MFA, payment and HTTPS BHASH credentials server-side. Use the same-origin /api/v1 proxy for media. Disable universal coverage, demo payments and lab test overrides in production. Verify the customer API base, CORS, allowed origins, socket connection, polling fallback and scheduled content against the deployment clock.

Back up MongoDB and rehearse restoration. Transactions require a replica set. Review existing duplicate keys before applying the declared indexes for document key and slug, document/version number, acknowledgement version/actor/audience, actor history and media archival date. Additive fields cover archivedAt, decision metadata, effective and expiry dates, digest, media dimensions and usage revisions. Use the new ContentAcknowledgement and MediaAsset collections. No destructive migration or historical acceptance backfill. Review pre-existing publications without hashes separately. Do not seed production. Provision a distinct legal reviewer and verify permissions with test identities before enabling mandatory terms.

For rollback, stop publishing, preserve acceptance and audit evidence, roll the customer deployment back first and use a compatible backend revision. Leave additive fields, collections and indexes intact. Rehearse old-client behavior before downgrading enforcement. Restore content as a new draft, repeat approval and publish. Never replace an accepted snapshot.

### Open release work

This pass adds version comparison in Studio and expiry data to CMS history. Remaining work includes full role delegation and revocation verification, deep partner and laboratory profiles, receiver shifts and verification, all requested homepage placements and content selection, full navigation/SEO and business settings, media scanning and replacement, complete SOP training and reminders, policy placement at every onboarding and consent step, population-based compliance reporting, every executive breakdown and drill-down, reconciliation controls beyond receipt repair, additional finance and tax reporting, integration probes and provider test controls. Existing modules cover portions of these areas. No claim of full parity, legal approval or deployment. Validate regional scoping, old and scheduled content, financial rule changes, clinical safety, audit retention, concurrent edits, failover, load, accessibility and every remaining screen with authorized staging users before release.

## Earlier phase notes

## Phase 1 - workspace and navigation
Baseline 87e9b07 already includes the booking lifecycle changes. The working tree was clean. The Vite customer app mounts RoleWorkspacePortal, EnterpriseShell and AdminPortalWorkspace from workspace packages. The Express backend mounts the super-admin and CMS routers, with MongoDB, portal JWT authentication, live account checks and existing audit records. Backend and customer have separate Vercel configurations. No second application, account system or client is needed.

Existing operational, catalogue, financial, laboratory, geography, MFA, role and SMS features remain in place. All eight supplied DLT strings match SMSTemplateRegistry. The active laboratory form already supports authorized drop receivers. The slider editor writes homepage-sliders but HomePage previously ignored it. No Cloudinary upload service was found.

Added Super Admin logo and fallback, enabled desktop collapse, grouped navigation and retained existing routes. Next steps cover publishing, agreements, oversight and testing. No deployment or production writes.
## Phase 2 - publishing
Extended ContentDocument and ContentVersion, added media storage and signed-in management routes using existing Express authentication. Added scheduled public selection, sanitized HTML, asset dependency checks, hero carousel, ordered section wrappers, website links, metadata and fallback pages. The existing public client reads /content/published with socket invalidation and timed refresh. Media uses MongoDB with a one MiB cap because only a Cloudinary delivery URL was present. The studio UI and end-to-end tests follow.

## Phase 3 - governed publication and acknowledgement
CMS editor is mounted inside the existing workspace. Draft, submit, approve, publish, schedule, archive, and restore as new draft use version IDs and the existing document collections. A different legal reviewer is required. The acceptance register uses per-user, per-version records and a digest. Mandatory checks apply only to new checkout, self-claim and lab acceptance. Active handover and report processing remain open. Authenticated resource endpoints use existing customer, lab, agent and admin middleware. Existing static legal pages are fallbacks. No terms have been drafted or published.

## Phase 4 - operational administration
The oversight routes reuse Booking, Sample, MedicalReport and Laboratory. They provide scoped status facets, search, time filters, aging and missing receiver queues. Reconciliation delegates to the existing receipt service. Apply requires an approval reference and bookings.reconcile. A production booking cannot route to the shared test receiver. Active clinical routes remain independent of new-work agreements.

## Phase 5 - financial and communication records
The financial ledger reads payments, refunds, commissions, settlements, agent earnings, payouts and effective compensation versions. Changes close the prior compensation version and create a new one transactionally. The OTP and SMS views project approved fields and separate submission and delivery states. BHASH requests require HTTPS. No payout automation, provider credentials or DLT text changes.
