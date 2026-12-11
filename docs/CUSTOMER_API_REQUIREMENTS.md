# Customer Portal API Requirements

This document tracks backend endpoints consumed by the redesigned Customer Portal (`customer/`) and identifies endpoints that are not yet implemented in `backend/` (which currently provides `/api/v1/health`, `/api/v1/ready`, and `/api/v1/docs`).

During development (`import.meta.env.DEV`), missing endpoints use clearly labelled development fixtures in `customer/src/services/devFixtures.ts`. Development fixtures are disabled in production builds.

## Implemented Backend Endpoints
- `GET /api/v1/health` — Liveness probe
- `GET /api/v1/ready` — Dependency readiness probe
- `GET /api/v1/docs` — OpenAPI / Swagger UI

## Pending Backend Endpoints Required for Full Live Integration
1. **Authentication & Sessions**
   - `POST /api/v1/auth/request-otp`
   - `POST /api/v1/auth/verify-otp`
   - `POST /api/v1/auth/login` (email/password)
   - `POST /api/v1/auth/register`
   - `POST /api/v1/auth/refresh`
   - `POST /api/v1/auth/logout`
2. **Catalog, Search & Serviceability**
   - `GET /api/v1/categories`
   - `GET /api/v1/tests` & `GET /api/v1/tests/:slug`
   - `GET /api/v1/packages` & `GET /api/v1/packages/:slug`
   - `GET /api/v1/labs` & `GET /api/v1/labs/:slug` & `GET /api/v1/labs/:id/tests`
   - `GET /api/v1/compare?testSlug=...`
   - `GET /api/v1/search?q=...`
   - `GET /api/v1/locations/cities` (`?popular=true`)
   - `GET /api/v1/locations/search?q=...`
   - `GET /api/v1/locations/cities/:cityId/areas`
   - `GET /api/v1/locations/serviceability?pincode=...`
   - `POST /api/v1/locations/reverse-geocode`
3. **Cart, Slots, Bookings & Payments**
   - `GET/POST/DELETE /api/v1/cart`
   - `GET /api/v1/slots?labId=...&date=...`
   - `POST /api/v1/bookings`, `GET /api/v1/bookings/me`, `GET /api/v1/bookings/:id`
   - `POST /api/v1/bookings/:id/cancel`, `POST /api/v1/bookings/:id/reschedule`
   - `POST /api/v1/payments/create-order`, `POST /api/v1/payments/verify`
4. **Account, Patients, Addresses, Reports & Support**
   - `GET/POST/PATCH /api/v1/patients`
   - `GET/POST/PATCH/DELETE /api/v1/addresses`
   - `GET /api/v1/reports/me`, `GET /api/v1/reports/:id`, `GET /api/v1/reports/:id/download`
   - `POST /api/v1/prescriptions` (multipart signed upload)
   - `GET /api/v1/offers`
   - `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`
   - `GET/POST /api/v1/support/tickets`
