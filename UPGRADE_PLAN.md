# Pathline Collection Partner Portal - Upgrade Implementation Plan

## Current State Analysis (Phase 1 Complete)

### What Exists (Working)
- ✅ Agent authentication with JWT + token versioning
- ✅ CollectionAgent model with 2dsphere index on dispatchLocation
- ✅ Booking model with full state machine (26 states) and statusHistory
- ✅ Sample model with chain-of-custody events
- ✅ PIN verification with AES-256-GCM + HMAC-SHA256 verifier
- ✅ Basic dispatch service with geospatial $near queries
- ✅ Socket.IO real-time setup with room-based targeting
- ✅ Earnings models (CompensationRule, EarningTransaction, Payout)
- ✅ Basic earnings service with haversine distance calculation
- ✅ OSRM routing service with polyline decoding
- ✅ Frontend portal with dashboard, assignments, samples, handover, earnings, performance, history, routes, profile, notifications, support
- ✅ Bottom navigation for mobile (5 tabs)
- ✅ Offline detection UI

### Critical Gaps Against 35-Point Spec

| Spec # | Feature | Status | Gap |
|--------|---------|--------|-----|
| 2 | Persistent sidebar + 11 routes | ⚠️ Partial | Frontend has 12 sections but no persistent sidebar; mobile bottom nav exists |
| 3 | Online/offline toggle + heartbeat | ⚠️ Partial | Toggle exists, heartbeat endpoint exists but no periodic client heartbeat |
| 4 | Geospatial dispatch with 2dsphere | ⚠️ Partial | Index exists, findEligibleAgents works, but no radius expansion logging |
| 5 | Real-time request feed (WebSocket/SSE) | ⚠️ Partial | Socket.IO setup exists, but offer TTL countdown not shown on frontend |
| 6 | Atomic order acceptance + PIN | ❌ Missing | Accept is not atomic (race condition); PIN verify separate from acceptance |
| 7 | Two-stage navigation | ❌ Missing | Only Agent→Customer; no Customer→Laboratory leg |
| 8 | Permanent 4-digit PIN | ✅ Done | Implemented with authenticated encryption |
| 9 | Booking lifecycle | ⚠️ Partial | States exist but transitions need validation; completion states unclear |
| 10 | Sample collection workflow | ⚠️ Partial | Barcode scan UI missing; condition enum not fully used |
| 11 | Lab handover + CoC | ⚠️ Partial | Handover page exists but no formal CoC signing |
| 12 | Customer live tracking | ❌ Missing | No customer-facing tracking |
| 13 | Earnings ledger | ⚠️ Partial | Models exist but no daily/weekly/monthly summaries with per-assignment breakdown |
| 14 | Performance analytics | ⚠️ Partial | Basic metrics; missing on-time arrival, avg duration, handover compliance |
| 15 | Collection history | ⚠️ Partial | Basic filters; missing CSV export, date range presets |
| 16 | Notifications center | ✅ Done | Implemented with read/unread, mark all read |
| 17 | Profile redesign | ⚠️ Partial | Basic fields; missing KYC status, documents, bank details |
| 18 | Support tickets | ✅ Done | Implemented |
| 19 | Admin dispatch management | ❌ Missing | No admin view of live agent map, manual dispatch |
| 20 | Database/API architecture | ⚠️ Partial | Models exist; need compound indexes, API versioning |
| 21 | Security/Privacy | ⚠️ Partial | PIN encryption good; need rate limiting, input sanitization |
| 22 | Network resilience | ⚠️ Partial | Offline UI; need retry queue, exponential backoff |
| 23 | Cross-dashboard sync | ⚠️ Partial | Socket events exist; need 4-portal coordination |
| 24 | Responsive design | ⚠️ Partial | Breakpoints defined; need tablet/laptop layouts |

## Implementation Phases

### Phase 2: Agent Availability, Location, Heartbeat (Week 1)
- [ ] Client-side periodic heartbeat (30s interval when ONLINE)
- [ ] Auto-offline after missed heartbeats (90s grace)
- [ ] Background location updates with battery optimization
- [ ] Dispatch location sync for geospatial queries

### Phase 3: Geospatial Dispatch & Real-time Offers (Week 1-2)
- [ ] Radius expansion logging and metrics
- [ ] Real-time offer feed with countdown timer (frontend)
- [ ] Offer expiration handling (auto-requeue)
- [ ] Atomic acceptance with conditional update + PIN pre-check

### Phase 4: Atomic Acceptance + PIN Verification (Week 2)
- [ ] Transaction-based acceptance (booking + agent activeAssignments + earnings reservation)
- [ ] PIN verification integrated into acceptance flow (not separate step)
- [ ] Failed attempt tracking with lockout (5 attempts → 5 min)

### Phase 5: Two-Stage Navigation (Week 2-3)
- [ ] Stage 1: Agent → Customer (integrated OSRM route)
- [ ] Stage 2: Customer → Laboratory (integrated OSRM route)
- [ ] Turn-by-turn instructions in-app
- [ ] Auto-switch on status transitions

### Phase 6: Sample Collection Workflow (Week 3)
- [ ] Barcode scanning (camera/QuaggaJS)
- [ ] Container type selector
- [ ] Fasting confirmation
- [ ] Quantity ML input
- [ ] Condition enum (GOOD, HEMOLYZED, etc.)
- [ ] Collection photos (optional)

### Phase 7: Laboratory Handover + CoC (Week 3)
- [ ] Formal handover screen with CoC signing
- [ ] Sample condition verification at lab
- [ ] Digital signature capture
- [ ] Chain-of-custody PDF generation

### Phase 8: Customer Live Tracking (Week 3-4)
- [ ] Customer portal tracking view
- [ ] Agent location sharing consent
- [ ] ETA calculation from routing service
- [ ] Push/SMS notifications on status changes

### Phase 9: Earnings Implementation (Week 4)
- [ ] Daily/weekly/monthly summary cards
- [ ] Per-assignment ledger with base, distance, incentives
- [ ] Settlement status (PENDING/APPROVED/PAID)
- [ ] Payout history with period labels
- [ ] CSV export

### Phase 10: Performance Analytics (Week 4)
- [ ] Completion rate, acceptance rate
- [ ] On-time arrival rate (scheduled vs actual)
- [ ] Average collection duration
- [ ] Handover compliance rate
- [ ] Sample rejection rate
- [ ] Verified ratings (if available)

### Phase 11: Collection History + Filters (Week 4)
- [ ] Date range presets (Today, Week, Month, Custom)
- [ ] Status multi-select filter
- [ ] Search by booking number, patient name, lab
- [ ] CSV export with all fields

### Phase 12: Notifications Center (DONE)

### Phase 13: Profile Redesign (Week 4-5)
- [ ] KYC status badge
- [ ] Document uploads (Aadhaar, PAN, certification)
- [ ] Bank details for payouts
- [ ] Service area management
- [ ] Availability schedule

### Phase 14: Support Tickets (DONE)

### Phase 15: Admin Dispatch Management (Week 5)
- [ ] Live agent map with clustering
- [ ] Manual dispatch override
- [ ] Reassign capability
- [ ] Dispatch analytics dashboard

### Phase 16: Database/API Architecture (Ongoing)
- [ ] Compound indexes for common queries
- [ ] API versioning headers
- [ ] Request validation schemas (Zod)
- [ ] Rate limiting per endpoint

### Phase 17: Security/Privacy (Ongoing)
- [ ] Rate limiting (express-rate-limit)
- [ ] Input sanitization
- [ ] PII masking in logs
- [ ] Audit logging for sensitive operations

### Phase 18: Network Resilience (Week 5)
- [ ] Retry queue for failed mutations
- [ ] Exponential backoff (1s, 2s, 4s, 8s, max 30s)
- [ ] Conflict resolution for offline edits
- [ ] Service worker for offline caching

### Phase 19: Cross-Dashboard Sync (Week 5-6)
- [ ] 4-portal event coordination (Customer, Agent, Lab, Admin)
- [ ] Consistent booking state across portals
- [ ] Real-time sync verification

### Phase 20: Responsive Design (Week 6)
- [ ] Breakpoint testing: 320, 375, 390, 430, 768, 1024, 1440
- [ ] Tablet sidebar collapse
- [ ] Desktop persistent sidebar
- [ ] Touch targets ≥ 44px

## File Changes Required

### Backend (New/Modified)
1. `backend/src/modules/agent/agent.routes.ts` - Enhance acceptance, add heartbeat validation, add navigation endpoints
2. `backend/src/services/dispatchService.ts` - Add radius expansion logging, offer TTL management
3. `backend/src/services/earningsService.ts` - Add daily/weekly/monthly aggregates, payout generation
4. `backend/src/services/routingService.ts` - Add two-stage routing, ETA calculation
5. `backend/src/services/notificationService.ts` - Add customer tracking notifications
6. `backend/src/sockets/realtime.ts` - Add 4-portal coordination events
7. `backend/src/middleware/rateLimiter.ts` - NEW: Rate limiting middleware
8. `backend/src/middleware/agentAuth.ts` - NEW: Enhanced agent auth with heartbeat validation
9. `backend/src/utils/retryQueue.ts` - NEW: Offline retry queue
10. `backend/src/models/Partner.ts` - Add KYC fields, bank details, availability schedule
11. `backend/src/models/Operations.ts` - Add collectionLocation GeoJSON, two-stage navigation fields

### Frontend (Modified)
1. `customer/src/pages/CollectionAgentPortal.tsx` - Major restructure: persistent sidebar, 11 routes, real-time offer feed
2. `customer/src/hooks/useAgentHeartbeat.ts` - NEW: Heartbeat management
3. `customer/src/hooks/useOfflineQueue.ts` - NEW: Offline mutation queue
4. `customer/src/components/agent/Sidebar.tsx` - NEW: Persistent sidebar
5. `customer/src/components/agent/OfferFeed.tsx` - NEW: Real-time offer cards with countdown
6. `customer/src/components/agent/NavigationView.tsx` - NEW: Two-stage navigation
7. `customer/src/components/agent/CollectionWorkflow.tsx` - NEW: Barcode scan, condition, photos
8. `customer/src/components/agent/HandoverCoC.tsx` - NEW: Lab handover with CoC signing
8. `customer/src/components/agent/EarningsDashboard.tsx` - NEW: Daily/weekly/monthly summaries
9. `customer/src/components/agent/PerformanceCharts.tsx` - NEW: Analytics charts
10. `customer/src/components/agent/HistoryTable.tsx` - NEW: Filterable history with CSV export
11. `customer/src/components/agent/ProfileEditor.tsx` - NEW: KYC, bank, schedule
12. `customer/src/components/agent/AdminDispatchView.tsx` - NEW: Admin map (conditional render)
13. `customer/src/services/marketplaceService.ts` - Add new API endpoints

### Shared Types
1. `packages/shared-types/src/states.ts` - Add two-stage navigation states, tracking events
2. `packages/shared-types/src/api.ts` - NEW: API contracts for new endpoints

## Testing Strategy
- Unit tests for earnings calculations, PIN encryption, state transitions
- Integration tests for dispatch flow, acceptance atomicity
- E2E tests for complete collection workflow
- Load tests for dispatch with 100+ concurrent agents
- Offline/online transition tests

## Deployment Checklist
- [ ] Environment variables for OSRM, encryption keys, rate limits
- [ ] MongoDB indexes created (2dsphere, compound)
- [ ] Socket.IO server scaled for WebSocket connections
- [ ] CDN for static assets
- [ ] Monitoring: heartbeat lag, dispatch latency, acceptance rate