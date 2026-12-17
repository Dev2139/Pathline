# PATHLINE Collection Partner Portal Upgrade — Product Requirements Document

## Overview

* **Summary**: Upgrade the existing Collection Partner (phlebotomist/courier) portal into a production-ready, real-time, location-based sample collection and laboratory delivery platform with on-demand logistics experience (dispatch, in-app navigation, customer PIN verification, specimen chain-of-custody, earnings).
* **Purpose**: Replace placeholder/partial implementations (earnings, route planner, structured collection, lab handover confirmation, real-time offers) with fully functional backend + frontend integrations across Collection Partner, Customer, Laboratory and Admin apps.
* **Target Users**: Collection agents (primary), customers (tracking + PIN), laboratory staff (handover/receipt), admin/dispatch operations.

## Goals

* Real-time nearby-offer dispatch with atomic acceptance and configurable radius.
* In-app turn-by-turn navigation to customer then laboratory using real road routing (no straight lines).
* Secure permanent 4-digit Customer Collection PIN with rate limiting, lockout, reset, and booking-scoped verification.
* Structured multi-specimen collection workflow and digital chain-of-custody with lab-confirmed handover.
* Real earnings ledger with admin-configurable compensation rules, idempotency, payouts.
* Persisted notifications with real-time push to agents.
* Mobile-first agent UI with bottom navigation and online/offline duty guard.
* Customer/lab/admin integration for live tracking, handover, dispatch and compensation.

## Non-Goals

* Building a native mobile app (web/PWA only).
* Replacing the existing auth/identity system.
* Rewriting customer, lab or admin portals end-to-end (only targeted integration changes).
* Production map/routing API key procurement (integrate provider abstraction; document required env vars).
* Payment provider integration for payouts (ledger + status management only).

## Background & Context

Existing stack: Express + Mongoose + Socket.IO + Redis(BullMQ) + JWT; React + Vite + Zustand + Tailwind + socket.io-client.
Already implemented: Booking state machine (`states.ts`), Booking/Sample models with custody events, CollectionAgent model (availability, location, pincodes), CustomerAccount collection PIN (encrypted + HMAC verifier), agent routes (dashboard, assignments, offers, accept/decline, verify-pin, status, support, availability, samples, heartbeat, performance, history, earnings\[UNAVAILABLE], service-area, notifications, location), lab RECEIVE/ACCEPT/REJECT, Notification model + dispatchNotification.
Gaps to close: earnings ledger, route planner, structured collection, lab handover guard, real-time offer push, PIN hardening (migration/lockout/reset/customer exposure), performance metric real calc, duty guard, customer/lab/admin integration.

## Functional Requirements

* **FR-1 Duty system**: Online/Offline toggle persists; going offline with an active assignment is blocked (complete/cancel/support workflow); duty duration tracked; GPS updates only while online.
* **FR-2 Dispatch**: Nearby offers computed from agent GPS + booking pickup coords within configurable radius (expandable); only online+verified agents; scheduled bookings offered near slot time; atomic accept (findOneAndUpdate status filter); decline/expiry re-offers next agent; unassigned retained in queue + admin notification.
* **FR-3 Route Planner**: Embedded map (Leaflet + OSM tiles) with real road route polyline from OSRM routing service; phases: to-customer, arrived, verify-PIN, collect, to-lab, arrived-lab, handover; ETA, distance, maneuvers, recenter, fullscreen.
* **FR-4 Customer Collection PIN**: Migration assigns PIN to customers without one; 4-digit, leading-zero preserved, permanent; backend verify with rate limit + temporary lockout; customer can reset; PIN shown in customer profile and active booking; never returned to agent/lab.
* **FR-5 Collection workflow**: Structured checklist (identity, consent, tests, specimens, containers, fasting, quantity, barcode, condition, storage); multiple specimens per booking; unique specimen IDs; confirm enables lab navigation.
* **FR-6 Lab handover**: Agent cannot mark sample RECEIVED/ACCEPTED; only lab RECEIVE endpoint transitions booking to SAMPLE\_RECEIVED; chain-of-custody timeline per specimen.
* **FR-7 Earnings ledger**: EarningTransaction model (base fee, distance, incentives, adjustments, status); admin CompensationRule config; idempotent generation once per completed assignment; payout records; agent earnings summary + history + download.
* **FR-8 Notifications**: Persisted Notification records for all operational events; real-time Socket.IO push to agent room; unread count + mark-read + deep links.
* **FR-9 Performance**: Real metrics from booking/sample lifecycle (on-time, collection duration, handover duration, accepted/rejected specimens, completion rate).
* **FR-10 Customer integration**: PIN in profile/active booking; assigned agent name + ETA; live agent location during journey; status timeline; reschedule/cancel/support.
* **FR-11 Lab integration**: Incoming specimens list with ETA, agent, barcode verify, handover confirm, accept/reject, recollection, chain-of-custody.
* **FR-12 Admin integration**: Live agent availability map, dispatch queue, active assignments, manual assign/reassign, agent verification, service area, dispatch radius, compensation rules, earnings ledger, payouts, support tickets, audit logs.
* **FR-13 Agent UI**: Mobile bottom nav (Dashboard, Assignments, Navigation, Earnings, Profile); redesigned pages with real data, loading/error/empty states, no raw DB IDs in breadcrumbs.

## Non-Functional Requirements

* **NFR-1 Security**: Server-side authz on every agent endpoint; no frontend-supplied IDs trusted; PIN never logged; PHI/location protected.
* **NFR-2 Reliability**: Atomic transitions; idempotent earnings; retry without duplication; offline-aware UI.
* **NFR-3 Performance**: Geospatial indexes; pagination on list endpoints.
* **NFR-4 Compatibility**: Backward-compatible schema additions (no destructive migrations); existing tests pass.
* **NFR-5 Accessibility**: Mobile-first, keyboard accessible, semantic markup.

## Constraints

* **Technical**: Existing Express/Mongoose/Socket.IO/React stack; Vercel deploy; use OSRM public demo for routing dev (document prod key requirement); Leaflet for maps (no paid key).
* **Business**: No hardcoded rates; PIN not unique platform-wide; lab destination never auto-swapped.
* **Dependencies**: MongoDB (2dsphere indexes), Redis (optional for queues), Socket.IO.

## Assumptions

* OSRM public API usable for dev routing; production requires self-hosted or paid key (documented).
* Customer accounts may exist without a PIN; migration assigns one.
* Agent `dispatchLocation` and booking `collectionLocation` GeoJSON Points are populated for dispatch/routing.

## Acceptance Criteria

### AC-1: Duty toggle persists and guards active assignments

* **Type**: `rule`
* **Given**: An agent is logged in with an active assignment (status AGENT\_EN\_ROUTE..SAMPLE\_IN\_TRANSIT)
* **When**: The agent attempts to switch availability to OFFLINE
* **Then**: The request is rejected with a clear message; the agent must complete, cancel, or open a support ticket first
* **Pass Condition**: Backend `/agent/availability` returns 409 when an active assignment exists and OFFLINE requested; availability persists in DB across refresh
* **Evidence**: Unit test of availability guard; manual refresh preserves status

### AC-2: Atomic acceptance prevents double-assignment

* **Type**: `rule`
* **Given**: A booking in AGENT\_ASSIGNMENT\_PENDING offered to two agents
* **When**: Both agents POST accept concurrently
* **Then**: Exactly one succeeds (200) and the other gets 409 ALREADY\_ASSIGNED
* **Pass Condition**: findOneAndUpdate with status:'AGENT\_ASSIGNMENT\_PENDING' filter; test simulates concurrent accepts
* **Evidence**: Integration test in backend/tests

### AC-3: PIN verification is booking-scoped and rate-limited

* **Type**: `rule`
* **Given**: Agent A has booking B (customer C1, PIN 1234)
* **When**: Agent enters another customer's PIN or wrong PIN repeatedly
* **Then**: Wrong PIN rejected 401; after N failed attempts the endpoint returns 429 lockout for a cooldown; correct PIN for C1 succeeds and only for booking B
* **Pass Condition**: Backend stores failed attempts + lockout; verify only against booking.customerId
* **Evidence**: Backend tests for wrong-PIN, cross-customer-PIN, lockout

### AC-4: Agent cannot mark lab acceptance

* **Type**: `rule`
* **Given**: A booking in SAMPLE\_COLLECTED/SAMPLE\_IN\_TRANSIT
* **When**: Agent POSTS status SAMPLE\_RECEIVED or SAMPLE\_ACCEPTED
* **Then**: Request rejected 400/409; only lab RECEIVE endpoint may set SAMPLE\_RECEIVED
* **Pass Condition**: Agent status endpoint rejects RECEIVED/ACCEPTED transitions; lab endpoint succeeds
* **Evidence**: Backend test asserting 409 for agent SAMPLE\_RECEIVED

### AC-5: Earnings generated exactly once per completed assignment

* **Type**: `rule`
* **Given**: A booking reaches SAMPLE\_ACCEPTED (qualifying completion)
* **When**: The earnings generation service runs (trigger or retry)
* **Then**: Exactly one EarningTransaction exists for that booking+agent; duplicate runs are no-ops
* **Pass Condition**: Unique index on (bookingId, agentId); idempotent upsert
* **Evidence**: Backend test running generator twice yields one transaction

### AC-6: Route Planner renders real road route polyline

* **Type**: `rubric`
* **Dimension**: Navigation fidelity
* **Scale**: 1-5
* **Anchors**: 1 = static iframe/marker only; 3 = polyline from routing API with ETA; 5 = turn-by-turn maneuvers + recenter + deviation recalc
* **Pass Threshold**: >= 4
* **Evidence**: Route Planner page shows Leaflet map with OSRM polyline, ETA, distance, maneuver list

### AC-7: Customer can view and reset their Collection PIN

* **Type**: `rule`
* **Given**: An authenticated customer
* **When**: They open profile or an active home-collection booking
* **Then**: Their 4-digit PIN is displayed; they can request a reset which generates a new PIN and invalidates the old
* **Pass Condition**: Customer API returns masked/full PIN in own profile; reset endpoint rotates PIN
* **Evidence**: Customer route tests

### AC-8: Real-time offer push to online agents

* **Type**: `rule`
* **Given**: An online agent connected via Socket.IO
* **When**: A new eligible home-collection booking is created
* **Then**: The agent receives a `booking:updated`/offer event in real time without polling
* **Pass Condition**: Socket.IO room `agent:<id>` receives event on booking creation; frontend updates offer list
* **Evidence**: Socket.IO test or manual observation

### AC-9: Completed bookings excluded from active route and offers

* **Type**: `rule`
* **Given**: A booking with status REPORT\_PUBLISHED/COMPLETED/CANCELLED
* **When**: Agent loads assignments/offers/route
* **Then**: It does not appear in active route or actionable offers
* **Pass Condition**: Backend filters exclude terminal statuses
* **Evidence**: API response assertions

### AC-10: Agent UI mobile bottom navigation present

* **Type**: `rule`
* **Given**: Agent portal on a mobile viewport
* **When**: Any authenticated page loads
* **Then**: A bottom nav bar with Dashboard, Assignments, Navigation, Earnings, Profile is visible and functional
* **Pass Condition**: AgentShell renders bottom nav at \<sm breakpoint; links route correctly
* **Evidence**: Component render test / manual

### AC-11: Performance metrics reflect real lifecycle data

* **Type**: `rubric`
* **Dimension**: Metric accuracy
* **Scale**: 1-5
* **Anchors**: 1 = all null/hardcoded; 3 = counts correct, durations null; 5 = counts + durations + rates computed from timestamps with defined denominators
* **Pass Threshold**: >= 4
* **Evidence**: `/agent/performance` returns non-null onTime/duration/handover metrics for seeded data

### AC-12: Lab handover requires lab confirmation

* **Type**: `rule`
* **Given**: Sample in IN\_TRANSIT
* **When**: Lab staff calls RECEIVE with matching sample/barcode
* **Then**: Sample status -> RECEIVED, booking -> SAMPLE\_RECEIVED, custody event recorded with lab actor; agent notified
* **Pass Condition**: Lab endpoint test; custody event present
* **Evidence**: Backend lab test

## Open Questions

* [ ] Production routing provider choice (OSRM self-host vs Mapbox/Google) — proceed with OSRM abstraction, document env var.
* [ ] Payout payment provider — out of scope; ledger statuses only.
