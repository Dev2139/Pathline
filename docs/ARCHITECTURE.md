# System Architecture — [BRAND_NAME]

## 1. Architectural Style
`[BRAND_NAME]` is structured as a **TypeScript monorepo** containing:
- **1 Modular Monolith Backend** (`backend/`) built with Express.js, Mongoose (MongoDB), Redis, BullMQ, and Socket.IO. Business capabilities are isolated into domain modules (`auth`, `users`, `patients`, `laboratories`, `agents`, `tests`, `packages`, `bookings`, `slots`, `samples`, `reports`, `payments`, `refunds`, `tracking`, `notifications`, `settlements`, `coupons`, `support`, `audit`) so high-scale domains (e.g., `tracking`, `notifications`, `reports`) can be extracted into microservices later without rewriting business logic.
- **5 Independent Frontend Applications** (`customer`, `admin`, `super-admin`, `collection-agent`, `laboratory`) built with React, Vite, TypeScript, Tailwind CSS, and shadcn/ui-compatible primitives.
- **4 Shared Workspace Packages** (`packages/shared-types`, `packages/validation`, `packages/api-client`, `packages/shared-ui`) enforcing strict dependency boundaries—frontend apps never import each other's private code.

```mermaid
flowchart TB
    subgraph Clients["Frontend Portals (Independent Builds & Auth Audiences)"]
        C["Customer Web/PWA\n:3000 | www.yourbrand.in"]
        CA["Collection Agent PWA\n:3003 | agent.yourbrand.in"]
        L["Laboratory Portal\n:3004 | lab.yourbrand.in"]
        A["Admin Portal\n:3001 | admin.yourbrand.in"]
        SA["Super Admin Portal\n:3002 | superadmin.yourbrand.in"]
    end

    subgraph Edge["Edge / Reverse Proxy (Nginx / CDN)"]
        RP["TLS Termination, Subdomain Routing, Rate Limiting, Security Headers"]
    end

    subgraph Backend["Modular Monolith Backend (:5000 | api.yourbrand.in)"]
        API["Express REST API (/api/v1)\nAuth, RBAC, Tenant Guard, Validation"]
        SM["State Machines\nBooking, Specimen, Payment, Report"]
        WS["Socket.IO Server\nAuthorized Tracking Rooms"]
        WQ["BullMQ Workers\nNotifications, Webhooks, PDF/AV Scan, SLA"]
    end

    subgraph Data["Data & External Providers (Behind Interfaces)"]
        MDB[("MongoDB Replica Set\nACID Transactions & Indexes")]
        RDS[("Redis\nCache, Rate Limits, Slot Locks")]
        S3[("Private S3 Storage\nEncrypted Medical Reports")]
        EXT["Razorpay | MSG91 | Email | FCM | Maps | Sentry"]
    end

    C & CA & L & A & SA --> RP
    RP --> API & WS
    API --> SM --> MDB
    API --> RDS
    API --> WQ --> EXT
    API --> S3
    WS --> RDS
```

---

## 2. Backend Module Layering
Each module under `backend/src/modules/<module>/` follows a clean layered architecture:
1. `*.routes.ts`: Express router, rate limiters, `authenticate(audience)`, `authorize(permission)`, `validate(zodSchema)`.
2. `*.controller.ts`: HTTP request/response mapping, correlation ID propagation, delegates to service.
3. `*.service.ts`: Business rules, state machine transitions, tenant scoping, transaction orchestration.
4. `*.repository.ts`: Mongoose queries with mandatory tenant/owner filters (prevents IDOR & cross-lab leakage).
5. `*.model.ts`: Mongoose schema, compound/geospatial/TTL indexes, schema validation.
6. `*.validation.ts`: Zod schemas (shared or extended from `@pathline/validation`).
7. `*.test.ts`: Unit and integration tests.

---

## 3. Provider Interfaces (`backend/src/integrations/`)
All third-party services are abstracted behind TypeScript interfaces with environment-driven factory selection:
- `PaymentProvider` → `RazorpayProvider` (test/live) | `MockPaymentProvider` (unit tests)
- `SmsProvider` → `Msg91Provider` | `ConsoleSmsProvider` (dev sandbox)
- `EmailProvider` → `SmtpEmailProvider` | `ConsoleEmailProvider` (dev sandbox)
- `PushProvider` → `FcmPushProvider` | `NoopPushProvider` (dev sandbox)
- `StorageProvider` → `S3PrivateStorageProvider` | `LocalEncryptedStorageProvider` (dev sandbox)
- `MapsProvider` → `GoogleMapsProvider` | `MapboxProvider` | `HaversineFallbackProvider`

---

## 4. Security Boundaries
- **Portal Audience Isolation**: JWT `aud` claim (`customer`, `agent`, `laboratory`, `admin`, `super-admin`) is verified on every request. A token issued for `customer` is rejected by `admin` or `laboratory` endpoints.
- **Tenant Isolation**: Every laboratory query enforces `laboratoryId` (and optional `branchId`) from the authenticated staff session, never trusting client-supplied `laboratoryId`.
- **Report Confidentiality**: Reports are stored in private storage with SHA-256 checksums. Downloads use authenticated streaming or short-lived signed URLs after verifying patient ownership, explicit `PatientAuthorization`, or clinical signatory role.
- **No Sensitive Data in Logs/Notifications**: Pino redaction strips `password`, `otp`, `token`, `authorization`, `cookie`, and report payloads.
