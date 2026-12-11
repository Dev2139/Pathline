# SLA Monitoring & Dispatch Workflow

## Acceptance SLA
- Default acceptance SLA: **10 minutes** from `dispatchEligibleAt` (configurable in `PlatformSetting` under `dispatch_sla_minutes`).
- `GET /api/v1/admin/sla-breaches` computes elapsed minutes server-side for bookings in `CONFIRMED` or `AGENT_ASSIGNMENT_PENDING` state beyond the SLA threshold, scoped by the caller's regional jurisdiction.

## PIN-Code & Qualification Matching
- `GET /api/v1/admin/matching-phlebotomists?bookingId=...` filters `CollectionAgent` records where `approvalStatus === 'APPROVED'` and `agentType === 'PHLEBOTOMIST'` (couriers are excluded from blood collection), prioritizing exact PIN code matches before city matches.
- `POST /api/v1/admin/bookings/:id/assign` prevents duplicate assignments (`409 ALREADY_ASSIGNED` unless `allowReassign: true`), validates regional scope on both booking and phlebotomist, and records an immutable `AuditLog` entry.
