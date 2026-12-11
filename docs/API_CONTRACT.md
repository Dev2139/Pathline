# REST API Contract & State Machine — [BRAND_NAME]

## 1. Conventions
- **Base Prefix**: `/api/v1`
- **Correlation ID**: Every request receives/propagates `X-Correlation-Id` (UUID v4) in response headers and structured logs.
- **Idempotency**: Mutating endpoints (`POST /bookings`, `POST /payments/create-order`, `POST /webhooks/razorpay`, `POST /specimens/collect`) support/require `Idempotency-Key` or gateway event IDs.
- **Standard Response Envelope**:
```json
{
  "success": true,
  "data": {},
  "meta": {
    "correlationId": "uuid",
    "pagination": { "page": 1, "limit": 20, "total": 100, "totalPages": 5 }
  }
}
```
- **Standard Error Envelope**:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable safe error message",
    "details": []
  },
  "meta": { "correlationId": "uuid" }
}
```

---

## 2. Booking & Fulfillment State Machine

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> PENDING_PAYMENT
    PENDING_PAYMENT --> CONFIRMED : Payment verified
    PENDING_PAYMENT --> PAYMENT_FAILED : Payment failed/expired
    CONFIRMED --> AGENT_ASSIGNMENT_PENDING
    AGENT_ASSIGNMENT_PENDING --> AGENT_ASSIGNED : Agent accepts
    AGENT_ASSIGNMENT_PENDING --> ASSIGNMENT_FAILED : Timeout/No agent
    AGENT_ASSIGNED --> AGENT_EN_ROUTE
    AGENT_EN_ROUTE --> AGENT_ARRIVED
    AGENT_ARRIVED --> PATIENT_VERIFIED : OTP + ID verified
    PATIENT_VERIFIED --> SAMPLE_COLLECTED : Barcode scanned
    PATIENT_VERIFIED --> COLLECTION_FAILED : Patient unavailable/refusal
    SAMPLE_COLLECTED --> SAMPLE_IN_TRANSIT
    SAMPLE_IN_TRANSIT --> SAMPLE_RECEIVED : Lab handover
    SAMPLE_RECEIVED --> SAMPLE_ACCEPTED : QC passed
    SAMPLE_RECEIVED --> SAMPLE_REJECTED : Hemolyzed/insufficient
    SAMPLE_REJECTED --> RECOLLECTION_REQUIRED
    SAMPLE_ACCEPTED --> PROCESSING
    PROCESSING --> REPORT_UNDER_REVIEW
    REPORT_UNDER_REVIEW --> REPORT_APPROVED : Signatory signs
    REPORT_APPROVED --> REPORT_PUBLISHED : Encrypted & notified
    REPORT_PUBLISHED --> COMPLETED

    CONFIRMED --> RESCHEDULED
    CONFIRMED --> CANCELLED
```

Every transition persists an `AuditLog` entry with `{ actorId, actorRole, previousState, newState, timestamp, reason, entityId }`.

---

## 3. Core Endpoint Groups (`/api/v1`)
- **Health & Meta**: `GET /health`, `GET /ready`, `GET /docs` (Swagger UI)
- **Auth**: `POST /auth/request-otp`, `POST /auth/verify-otp`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/logout-all`
- **Catalog & Discovery**: `GET /tests`, `GET /tests/:slug`, `GET /packages`, `GET /packages/:slug`, `GET /labs`, `GET /labs/:slug`, `GET /labs/:id/tests`, `GET /compare`, `GET /serviceability`, `GET /slots`
- **Customer & Patients**: `GET/POST /patients`, `POST /patients/:id/authorize`, `GET/POST /addresses`, `GET/POST /cart`
- **Bookings & Payments**: `POST /bookings`, `GET /bookings/me`, `GET /bookings/:id`, `POST /bookings/:id/cancel`, `POST /bookings/:id/reschedule`, `POST /payments/create-order`, `POST /payments/verify`, `POST /webhooks/razorpay`
- **Agent Field Ops**: `GET /agents/me/assignments`, `POST /assignments/:id/accept`, `POST /assignments/:id/reject`, `POST /assignments/:id/arrive`, `POST /assignments/:id/verify-patient`, `POST /specimens/collect`, `POST /specimens/:id/handover`
- **Laboratory Ops**: `GET /laboratory/bookings`, `POST /laboratory/specimens/:id/receive`, `POST /laboratory/specimens/:id/reject`, `POST /laboratory/reports`, `POST /laboratory/reports/:id/approve`, `POST /laboratory/reports/:id/publish`
- **Reports (Private)**: `GET /reports/me`, `GET /reports/:id`, `GET /reports/:id/download`
- **Admin & Super Admin**: `GET /admin/dashboard`, `POST /admin/assignments`, `GET /super-admin/analytics`, `GET /super-admin/audit-logs`, `PATCH /super-admin/feature-flags/:key`
