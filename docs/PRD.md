# Product Requirements Document (PRD) — [BRAND_NAME]

> **Status**: Phase 1 — Foundation  
> **Brand Placeholder**: `[BRAND_NAME]` (fully configurable via `packages/shared-types` brand config & environment variables)  
> **Disclaimer**: All demonstration laboratories, accreditations, reviews, medical reports, and financial records in development/staging are strictly fictional. Production launch requires independent legal, clinical, cybersecurity, and operational review.

---

## 1. Vision & Business Model
`[BRAND_NAME]` is a multi-vendor diagnostic healthcare marketplace for India. Analogous to food/hyperlocal marketplaces (Zomato/Swiggy) in discovery, real-time tracking, and order lifecycle orchestration, `[BRAND_NAME]` enables patients to:
1. Discover and compare verified diagnostic laboratories and standardized tests/packages by location (City & PIN code).
2. Schedule doorstep blood/specimen sample collection by qualified phlebotomists (Collection Agents) or book lab visits.
3. Track their assigned phlebotomist live during the authorized collection window.
4. Receive verified, encrypted digital medical reports privately online with strict chain-of-custody and patient authorization controls.

---

## 2. Reference Websites & Design Study
The following reference platforms inform information architecture, discovery UX, booking flows, and healthcare credibility (without copying proprietary assets, designs, or code):
- **Diagnostic Platforms**: Metropolis India (`metropolisindia.com`), Agilus Diagnostics (`agilusdiagnostics.com`), Tata 1mg Labs (`1mg.com/labs`), Redcliffe Labs (`redcliffelabs.com`), Max Lab (`maxlab.co.in`), Neuberg Diagnostics (`neubergdiagnostics.com`), Pathkind Labs (`pathkindlabs.com`).
- **Marketplace & Slot UX**: BookMyShow (`in.bookmyshow.com`) for slot selection & checkout flow; Zomato & Swiggy for multi-vendor discovery, live tracking, and order lifecycle UX.

> **Limitation Note**: External reference websites were not scraped or fetched during automated workspace setup; UX patterns are synthesized from standard Indian diagnostic e-commerce conventions (PIN-based serviceability, test parameter counts, fasting/prep badges, slot pickers, and multi-step tracking timelines).

---

## 3. Portals & Target Users
| Portal | Dev URL | Prod Subdomain | Target Users | Core Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Customer Web / PWA** | `localhost:3000` | `www.yourbrand.in` | Patients & authorized family caregivers | Test/lab discovery, comparison, booking, live tracking, private report access |
| **Admin Portal** | `localhost:3001` | `admin.yourbrand.in` | Regional/Operations Admins | Daily operations, dispatch, zone/slot management, refunds, support tickets |
| **Super Admin Portal** | `localhost:3002` | `superadmin.yourbrand.in` | Platform Owners, Security & Finance Leads | Multi-org onboarding, RBAC, commission/tax rules, feature flags, audit logs |
| **Collection Agent PWA** | `localhost:3003` | `agent.yourbrand.in` | Qualified Phlebotomists & Specimen Couriers | Mobile-first field app: assignments, OTP/patient verification, barcode custody, lab handover |
| **Laboratory Portal** | `localhost:3004` | `lab.yourbrand.in` | Lab Owners, Managers, Techs, Signatories | Multi-tenant lab ops: catalog, capacity, specimen receipt, processing, report sign-off |
| **Backend API** | `localhost:5000` | `api.yourbrand.in` | All portals + webhooks | Modular monolith REST (`/api/v1`) + Socket.IO + BullMQ workers |

---

## 4. Core Functional Requirements
1. **Serviceability & Discovery**: City/PIN code lookup, debounced autocomplete (tests, aliases, categories, labs), clinical equivalence comparison, server-side pagination, Redis-cached catalog.
2. **Cart, Slot Reservation & Checkout**: Multi-patient & multi-lab fulfillment groups, temporary Redis/DB slot reservations to prevent concurrent overbooking, server-side pricing in integer paise, Razorpay integration (test mode initially) with webhook idempotency.
3. **Booking & Specimen Lifecycle**: Backend-enforced state machine (`DRAFT` → `PENDING_PAYMENT` → `CONFIRMED` → `AGENT_ASSIGNMENT_PENDING` → `AGENT_ASSIGNED` → `AGENT_EN_ROUTE` → `AGENT_ARRIVED` → `PATIENT_VERIFIED` → `SAMPLE_COLLECTED` → `SAMPLE_IN_TRANSIT` → `SAMPLE_RECEIVED` → `SAMPLE_ACCEPTED` → `PROCESSING` → `REPORT_UNDER_REVIEW` → `REPORT_APPROVED` → `REPORT_PUBLISHED` → `COMPLETED`) plus exception states.
4. **Chain of Custody**: Unique specimen barcode/QR IDs, collection & handover timestamps, temperature/condition logging, recollection workflow on rejection.
5. **Private Medical Report Delivery**: Private S3-compatible object storage, authenticated streaming / short-lived signed URLs, patient/guardian authorization checks, signatory approval separation, immutable report versions & access logs, zero medical data in SMS/email/push previews or agent devices.
6. **Multilingual & Premium Modules (Feature-Flagged)**: English, Hindi, Gujarati; prescription upload (requiring user confirmation before cart add); corporate checkups; loyalty/referrals; historical trends (preserving lab units & reference ranges without auto-diagnosis).

---

## 5. Non-Functional & Compliance Requirements
- **Security**: OWASP ASVS alignment, Argon2id/bcrypt password hashing, short-lived JWTs + refresh token rotation, portal-isolated audiences, MFA for Admin/Super Admin, strict CORS, Helmet/CSP, rate limiting, tamper-evident audit logs.
- **Privacy (India DPDP & Healthcare)**: Explicit consent records, patient authorization for adult family members, data access/correction/deletion workflows, retention policies, no unverified legal compliance claims.
- **Accessibility & Performance**: WCAG 2.2 AA target, keyboard navigation, `prefers-reduced-motion` support, mobile-first 44px+ touch targets, Core Web Vitals optimization, lazy-loaded routes.
