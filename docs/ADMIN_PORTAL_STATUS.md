# Admin Portal Status (`admin/`, `localhost:3001`)

**Last Updated**: 2026-12-10  
**Scope**: Operations Admin Portal + Backend RBAC & MongoDB Integration

## Implemented
- **Authentication & MFA**: Split-screen Admin login + mandatory 6-digit MFA verification (`POST /api/v1/auth/admin/login`, `POST /api/v1/auth/admin/verify-mfa`) with portal-isolated `admin` JWT audience.
- **Operations Overview (`/dashboard`)**: KPI cards (bookings, pending assignments, active collections, authorized revenue, samples in transit, pending reports, active labs, online phlebotomists), Recharts bar & donut charts, operational alerts, and recent bookings.
- **Bookings & Dispatch (`/bookings`)**: Search, status filtering, booking detail `SideDrawer`, qualified phlebotomist assignment, and backend-enforced booking state machine transitions.
- **Catalogue (`/tests`)**: Test listing and `Create Test` drawer persisting directly to MongoDB (`POST /api/v1/admin/catalogue/tests`).
- **Laboratories (`/labs`), Agents (`/agents`), Samples (`/samples`), Report Workflow (`/reports`), Finance (`/finance`), Support (`/support`)**, plus `Ctrl+K` Global Search.
- **PHI Isolation**: `/api/v1/admin/reports` returns operational metadata only; `storageKey` and medical values are excluded.
