# Implementation Roadmap — [BRAND_NAME]

| Phase | Scope | Key Deliverables | Verification Gate |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Planning & Foundation | Docs (PRD, Architecture, DB, Permissions, API, Design System), Monorepo (`pnpm`), Shared packages, Backend skeleton + health/Swagger, 5 Frontend skeletons, Docker Compose (Mongo RS + Redis) | Lint, TypeScript check, Unit tests, All builds pass |
| **Phase 2** | Customer Marketplace | Homepage, Auth (OTP + password + sessions), Search & autocomplete, Test & Lab catalogs, Comparison, Cart, Checkout UI, Customer dashboard | Lint, Typecheck, Component & route tests, Build |
| **Phase 3** | Booking & Payment Engine | Serviceability, Redis slot reservations, Booking state machine, Razorpay test integration + idempotent webhooks, Refunds, Notifications (BullMQ) | Concurrency tests, Webhook idempotency tests, State machine tests |
| **Phase 4** | Collection Agent PWA | Agent auth & onboarding, Assignment accept/reject, Live Socket.IO tracking, OTP/patient verification, Barcode collection, Chain-of-custody, Offline queue | Agent flow tests, Privacy/no-report-access tests |
| **Phase 5** | Laboratory Portal | Multi-tenant lab onboarding, Catalog/slot management, Sample receipt & QC, Result entry, Signatory approval, Encrypted private report delivery | Tenant isolation tests, Report privacy & IDOR tests |
| **Phase 6** | Admin & Super Admin | Ops dashboard, Live dispatch map, Zone/slot/coupon/refund management, RBAC & MFA, Commission/tax config, Audit logs | RBAC & MFA tests, Admin non-report-access tests |
| **Phase 7** | Quality, Seed & Deployment | Comprehensive synthetic seed data (10 labs, 20 agents, 50 tests, 15 packages, 100 bookings), Playwright E2E suite, Accessibility & perf audit, CI/CD, Deployment docs | Full E2E suite, Security & privacy checklist, Production build |
