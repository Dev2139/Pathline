# [BRAND_NAME] — Multi-Vendor Diagnostic Healthcare Marketplace

A production-oriented MERN + TypeScript monorepo for an Indian diagnostic healthcare marketplace enabling doorstep blood sample collection, real-time phlebotomist tracking, multi-tenant laboratory operations, and private encrypted medical report delivery.

> **Note**: `[BRAND_NAME]` is a configurable brand placeholder. All demonstration laboratories, accreditations, medical reports, and financial records in development/seed data are strictly fictional.

## Monorepo Structure

```text
├── customer/           # Customer Web & PWA (localhost:3000)
├── admin/              # Operations Admin Portal (localhost:3001)
├── super-admin/        # High-Security Super Admin Portal (localhost:3002)
├── collection-agent/   # Phlebotomist / Courier Field PWA (localhost:3003)
├── laboratory/         # Multi-Tenant Laboratory Portal (localhost:3004)
├── backend/            # Modular Monolith Express + MongoDB + Redis API (localhost:5000)
├── packages/
│   ├── shared-types/   # Domain types, enums, state machines, brand config
│   ├── validation/     # Shared Zod schemas
│   ├── api-client/     # Typed HTTP client with correlation IDs & auth refresh
│   └── shared-ui/      # Design tokens & accessible UI primitives
├── infrastructure/     # Reverse proxy, deployment & monitoring configs
├── scripts/            # Seed, migration, and verification scripts
└── docs/               # PRD, Architecture, DB Design, Permissions, API Contract
```

## Prerequisites

- Node.js >= 20
- pnpm >= 9 (`corepack enable pnpm`)
- Docker & Docker Compose (for local MongoDB Replica Set & Redis)

## Quick Start

1. Copy `.env.example` to `.env` (and per-app `.env.example` files).
2. Start infrastructure: `docker compose up -d`
3. Install dependencies: `pnpm install`
4. Run typecheck & lint: `pnpm typecheck && pnpm lint`
5. Start backend: `pnpm dev:backend`
6. Start any frontend portal: `pnpm dev:customer`, `pnpm dev:admin`, `pnpm dev:super-admin`, `pnpm dev:agent`, `pnpm dev:lab`

## Customer Package Booking Configuration

The customer package flow uses verified customer sessions, customer-owned patient/address records, server-calculated package prices, and configured collection slots. OTP delivery is unavailable until `OTP_PROVIDER_URL` and `OTP_PROVIDER_API_KEY` point to an approved SMS adapter that accepts `POST` JSON `{ "phone": "+91...", "message": "..." }` with a bearer token. Live OTP responses never include the OTP.

For this college-project demo, `OTP_DEMO_MODE` defaults to `true`. It accepts only the reserved fictional number `+91 0000000000` with code `123456`, creates a separate demo-marked customer account, and sends no SMS. The demo phone cannot sign into an existing non-demo customer account. Demo users can walk through the booking screens, but slot selection does not reserve capacity and the final step does not create a real booking or payment. Ask presenters to use fictional profile, patient, and address details. Set `OTP_DEMO_MODE=false` before using the backend for real customers. Alternatively, `OTP_TEST_MODE=true` is restricted to the comma-separated 10-digit numbers in `OTP_TEST_ALLOWED_PHONES` and uses `OTP_TEST_CODE`; it remains unavailable in production.

Collection slots are not generated automatically. Operations users with `bookings.manage` can configure and maintain slots through `/api/v1/admin/collection-slots`; only configured, active slots are offered to customers. Online payment remains unavailable until a payment-gateway integration is implemented. Pay-at-collection remains disabled unless explicitly enabled with `PAY_AT_COLLECTION_ENABLED=true` and an operational collection/payment-verification process is in place.

## Documentation

- [Product Requirements](docs/PRD.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [Database Design](docs/DATABASE_DESIGN.md)
- [Permission Matrix](docs/PERMISSION_MATRIX.md)
- [API Contract & State Machine](docs/API_CONTRACT.md)
- [Design System](docs/DESIGN_SYSTEM.md)
- [Implementation Roadmap](docs/IMPLEMENTATION_ROADMAP.md)
- [Project Status](PROJECT_STATUS.md)
- [Architecture Decisions](ARCHITECTURE_DECISIONS.md)
