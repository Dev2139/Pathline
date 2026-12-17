# PATHLINE Collection Partner Portal Upgrade — Implementation Plan

## Task 1: Duty system guard + persistence
- **Status**: `pending`
- **Priority**: high
- **Depends On**: None
- **Description**:
  - Add `currentDutyStartedAt`, `lastSeenAt` to CollectionAgent model.
  - Backend `/agent/availability`: reject OFFLINE when agent has an active assignment (status in AGENT_ASSIGNED..SAMPLE_IN_TRANSIT); return 409 with guidance. Persist availability + duty timestamps.
  - Frontend Overview: toggle calls API, shows duty duration, handles 409 with a modal offering complete/cancel/support.
- **Acceptance Criteria Addressed**: AC-1
- **Test Requirements**:
  - `rule` TR-1.1: POST availability OFFLINE with active assignment returns 409 and DB availability unchanged; evidence: backend test.
  - `rule` TR-1.2: POST availability ONLINE sets duty start and persists; evidence: backend test + DB query.

## Task 2: Dispatch engine — radius, eligibility, real-time push, expiry
- **Status**: `pending`
- **Priority**: high
- **Depends On**: None
- **Description**:
  - Add `DispatchConfig` (radiusKm, expandRadiusKm, maxAgents, offerTtlSec) to Governance/settings model or env.
  - Backend: when a HOME booking reaches AGENT_ASSIGNMENT_PENDING, run `dispatchService.findEligibleAgents(booking)` using 2dsphere near query on agent.dispatchLocation within radius; expand if none; filter online+verified+pincodes/authorizedLab+workload.
  - Set `acceptanceDeadline` = now + offerTtl. Emit Socket.IO offer event to each eligible agent's room.
  - `offers` endpoint returns only eligible non-expired offers with distance, earnings estimate, expiry.
  - Decline/expiry re-offer next agent; if none, admin notification + booking stays in queue.
- **Acceptance Criteria Addressed**: AC-2, AC-8, AC-9
- **Test Requirements**:
  - `rule` TR-2.1: Booking created -> eligible online agent receives Socket.IO offer; evidence: socket capture.
  - `rule` TR-2.2: Expired offer (acceptanceDeadline past) excluded from offers list; evidence: test with backdated deadline.
  - `rule` TR-2.3: Offline agent not in eligible set; evidence: dispatchService test.

## Task 3: Atomic acceptance + lifecycle synchronization
- **Status**: `pending`
- **Priority**: high
- **Depends On**: Task 2
- **Description**:
  - Keep findOneAndUpdate atomic accept. Add `agentAcceptedAt`, dispatch to other eligible agents (remove offer).
  - On accept, emit booking:updated to customer + agent rooms; create notification.
  - Ensure accept validates online status, service area, eligibility.
- **Acceptance Criteria Addressed**: AC-2
- **Test Requirements**:
  - `rule` TR-3.1: Two concurrent accepts -> one 200 one 409; evidence: concurrent test using Promise.all.

## Task 4: Customer Collection PIN hardening (migration, lockout, reset, exposure)
- **Status**: `pending`
- **Priority**: high
- **Depends On**: None
- **Description**:
  - Migration script: assign random 4-digit PIN (encrypted + verifier) to CustomerAccounts missing one.
  - Add `pinFailedAttempts`, `pinLockedUntil` to CustomerAccount.
  - `/agent/assignments/:id/verify-pin`: increment attempts; lock for 5 min after 5 failures; audit log; never return PIN.
  - Customer routes: GET own PIN in profile + active booking; POST reset-PIN (rotate, invalidate old, log).
  - Ensure PIN label "Customer Collection PIN" everywhere.
- **Acceptance Criteria Addressed**: AC-3, AC-7
- **Test Requirements**:
  - `rule` TR-4.1: 5 wrong PINs -> 429 lockout; correct after cooldown works; evidence: backend test.
  - `rule` TR-4.2: Agent API response never contains customer PIN; evidence: grep + response assertion.
  - `rule` TR-4.3: Customer reset rotates PIN; old PIN no longer verifies; evidence: backend test.

## Task 5: Earnings ledger — models, rules, idempotent generation, payouts
- **Status**: `pending`
- **Priority**: high
- **Depends On**: None
- **Description**:
  - New models: `CompensationRule` (baseFeePaise, perKmPaise, incentiveRules, effectiveFrom, isActive), `EarningTransaction` (agentId, bookingId, bookingNumber, baseFee, distanceFee, incentives, adjustments, totalPaise, status PENDING/APPROVED/PAID, generatedAt, paidAt, payoutId), `Payout` (agentId, period, totalPaise, status, reference).
  - `earningsService.generateForBooking(booking, agent)`: compute from rules + booking distance; idempotent upsert by unique (bookingId, agentId).
  - Trigger on booking SAMPLE_ACCEPTED (or SAMPLE_RECEIVED per rule). Admin endpoints to configure rules, approve, mark paid.
  - `/agent/earnings`: real summary (today/week/month/pending/paid) + history + CSV download.
- **Acceptance Criteria Addressed**: AC-5
- **Test Requirements**:
  - `rule` TR-5.1: generateForBooking called twice -> one EarningTransaction; evidence: count assertion.
  - `rule` TR-5.2: `/agent/earnings` returns non-null summary when transactions exist; evidence: API test.

## Task 6: In-app Route Planner (map + real routing + phases)
- **Status**: `pending`
- **Priority**: high
- **Depends On**: Task 3
- **Description**:
  - Add `leaflet` + `react-leaflet` (or lightweight) to collection-agent.
  - New `RoutePlannerPage`: Leaflet map with OSM tiles; fetch route from backend routing proxy (`GET /agent/routing/route?from..&to..`) which calls OSRM public API (configurable base URL env `OSRM_BASE_URL`).
  - Render road polyline, ETA, distance, maneuver list. Phases: to-customer (show customer details + Mark Arrived), verify-PIN (4-digit inputs), collect (checklist), to-lab (lab details + Mark Arrived at Lab), handover.
  - Recenter, fullscreen, live agent position from watchPosition.
  - Backend routing proxy to avoid exposing OSRM directly and allow provider swap.
- **Acceptance Criteria Addressed**: AC-6
- **Test Requirements**:
  - `rubric` TR-6.1: Navigation fidelity; scale 1-5; anchors 1=iframe, 3=polyline+ETA, 5=maneuvers+recenter; threshold >=4; evidence: route renders polyline + ETA + maneuvers.
  - `rule` TR-6.2: Backend routing proxy returns polyline coordinates from OSRM; evidence: endpoint test with mocked fetch.

## Task 7: Structured sample collection workflow + multi-specimen
- **Status**: `pending`
- **Priority**: high
- **Depends On**: Task 4
- **Description**:
  - Extend Sample model: containerType, fastingConfirmed, quantityMl, condition, storageTemp, collectedByName, barcode required.
  - Booking can have multiple samples (one per patient/test). `/agent/assignments/:id/samples` returns expected specimens with lab-defined requirements.
  - Collection checklist UI: identity confirmed, consent, each specimen (container, quantity, condition, barcode scan), notes. Confirm only when all required complete.
  - POST `/agent/assignments/:id/collect`: validates all specimens present, creates/updates Sample docs with custody events, sets booking SAMPLE_COLLECTED, auto-advance to lab navigation.
- **Acceptance Criteria Addressed**: AC-6 (collect phase)
- **Test Requirements**:
  - `rule` TR-7.1: Cannot confirm collection without all specimens' required fields; evidence: 400 test.
  - `rule` TR-7.2: Multiple samples created for multi-patient booking; evidence: count test.

## Task 8: Lab handover guard + chain-of-custody
- **Status**: `pending`
- **Priority**: high
- **Depends On**: Task 7
- **Description**:
  - Agent status endpoint: disallow transitions to SAMPLE_RECEIVED, SAMPLE_ACCEPTED, PROCESSING (agent max = SAMPLE_IN_TRANSIT).
  - Lab RECEIVE/ACCEPT/REJECT already exists; ensure custody events include lab actor; emit notification to agent on receive/accept/reject.
  - Agent "Mark Arrived at Lab" sets booking SAMPLE_IN_TRANSIT and sample IN_TRANSIT; shows handover pending screen.
  - Chain-of-custody timeline in Sample Tracking page.
- **Acceptance Criteria Addressed**: AC-4, AC-12
- **Test Requirements**:
  - `rule` TR-8.1: Agent POST status SAMPLE_RECEIVED returns 409; evidence: backend test.
  - `rule` TR-8.2: Lab RECEIVE sets sample RECEIVED + booking SAMPLE_RECEIVED + custody event; evidence: lab test.

## Task 9: Real-time notifications (persisted + push + read)
- **Status**: `pending`
- **Priority**: medium
- **Depends On**: None
- **Description**:
  - `/agent/notifications`: return persisted Notification docs (not derived from bookings) for the agent.
  - Add mark-as-read, mark-all-read, unread count endpoint.
  - Wire dispatchNotification for: new offer, accepted, rescheduled, cancelled, reminder, handover confirmed, rejection, recollection, earnings, payout, support.
  - Frontend: listen to `notification:new` Socket event; update unread badge.
- **Acceptance Criteria Addressed**: AC-8
- **Test Requirements**:
  - `rule` TR-9.1: POST mark-read sets isRead true; evidence: API test.
  - `rule` TR-9.2: New offer creates Notification doc + emits socket event; evidence: test.

## Task 10: Performance metrics real calculation
- **Status**: `pending`
- **Priority**: medium
- **Depends On**: Task 8
- **Description**:
  - `/agent/performance`: compute onTimeArrivalRate (arrived before slot end), averageCollectionDuration (SAMPLE_COLLECTED - AGENT_ARRIVED), averageLabDeliveryDuration (SAMPLE_RECEIVED - SAMPLE_COLLECTED), accepted/rejected specimens, completion rate with defined denominators.
- **Acceptance Criteria Addressed**: AC-11
- **Test Requirements**:
  - `rubric` TR-10.1: Metric accuracy; scale 1-5; anchors 1=null, 3=counts, 5=durations+rates; threshold >=4; evidence: non-null durations for seeded timestamps.

## Task 11: Customer app integration (PIN, agent, live location, timeline)
- **Status**: `pending`
- **Priority**: medium
- **Depends On**: Task 4, Task 3
- **Description**:
  - Customer profile page: display Customer Collection PIN + reset button.
  - Active booking detail: show PIN, assigned agent name + ETA, live agent location (only during AGENT_EN_ROUTE..SAMPLE_COLLECTED), status timeline.
  - Customer API: GET booking returns agent details + live location (scoped to journey); never expose agent home location.
- **Acceptance Criteria Addressed**: AC-7
- **Test Requirements**:
  - `rule` TR-11.1: Customer booking API returns PIN for own active booking; evidence: test.
  - `rule` TR-11.2: Agent location not returned when booking not in active journey; evidence: null location field.

## Task 12: Admin dispatch + compensation configuration
- **Status**: `pending`
- **Priority**: medium
- **Depends On**: Task 2, Task 5
- **Description**:
  - Admin endpoints: GET dispatch queue (unassigned bookings), GET active agents with location, POST manual assign/reassign, GET/POST compensation rules, GET earnings ledger, POST payout approve/paid, GET support tickets.
  - Reuse existing admin routes; add new sub-routes under `/admin`.
- **Acceptance Criteria Addressed**: AC-5, AC-8
- **Test Requirements**:
  - `rule` TR-12.1: Admin manual assign sets assignedAgentId + status AGENT_ASSIGNED atomically; evidence: test.
  - `rule` TR-12.2: Compensation rule CRUD with admin auth; evidence: test.

## Task 13: Collection agent UI redesign + mobile bottom nav
- **Status**: `pending`
- **Priority**: medium
- **Depends On**: Task 1, Task 6
- **Description**:
  - AgentShell: add mobile bottom nav (Dashboard, Assignments, Navigation, Earnings, Profile).
  - Redesign Overview (greeting, verification, toggle, GPS status, today metrics, active assignment Resume Navigation, nearby offers, schedule, activity).
  - Rework Assignments (filters, search, pagination, timeline, resume nav).
  - Add Route Planner nav entry.
  - Earnings page real data + charts + download.
  - Sample Tracking with chain-of-custody.
  - Performance page real metrics.
  - Collection History real data.
  - Profile page complete.
  - Support page ticket creation + list.
  - Remove raw DB IDs from breadcrumbs/titles.
- **Acceptance Criteria Addressed**: AC-10, AC-6
- **Test Requirements**:
  - `rule` TR-13.1: AgentShell renders bottom nav items at mobile breakpoint; evidence: render test.
  - `rubric` TR-13.2: UI polish; scale 1-5; anchors 1=placeholder, 3=functional, 5=premium responsive; threshold >=4; evidence: manual review.

## Task 14: Booking lifecycle synchronization across apps
- **Status**: `pending`
- **Priority**: medium
- **Depends On**: Task 3, Task 8
- **Description**:
  - Ensure all status transitions emit `booking:updated` Socket event and notifications to customer + agent + lab + admin as relevant.
  - Customer TrackBookingPage, Lab workspace, Admin dashboard refresh on socket event.
- **Acceptance Criteria Addressed**: AC-12
- **Test Requirements**:
  - `rule` TR-14.1: Status transition emits booking:updated with bookingNumber; evidence: socket spy test.

## Task 15: End-to-end tests + lint/typecheck/build
- **Status**: `pending`
- **Priority**: high
- **Depends On**: Tasks 1-14
- **Description**:
  - Add backend integration tests covering: booking -> dispatch -> accept -> route -> arrive -> PIN -> collect -> lab receive -> earnings.
  - Run `pnpm -r typecheck`, `pnpm -r lint`, `pnpm -r test`, production builds. Fix failures.
- **Acceptance Criteria Addressed**: AC-1..AC-12
- **Test Requirements**:
  - `rule` TR-15.1: Backend test suite passes; evidence: vitest output.
  - `rule` TR-15.2: All workspace typechecks pass; evidence: tsc output.
