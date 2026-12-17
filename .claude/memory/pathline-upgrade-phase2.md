---
name: pathline-upgrade-phase2
description: Phase 2 - Client-side heartbeat, auto-offline, background location
metadata:
  type: project
---

# Phase 2: Agent Availability, Location & Heartbeat

## Goals (from UPGRADE_PLAN.md)
1. **Client-side periodic heartbeat** - 30s interval when ONLINE
2. **Auto-offline after missed heartbeats** - 90s grace period (3 missed heartbeats)
3. **Background location updates** with battery optimization
4. **Dispatch location sync** for geospatial queries

## Files to create/modify:
- `customer/src/hooks/useAgentHeartbeat.ts` - NEW: Frontend heartbeat hook
- `customer/src/hooks/useBackgroundLocation.ts` - NEW: Background location hook
- `customer/src/pages/CollectionAgentPortal.tsx` - INTEGRATE: Use the hooks
- `backend/src/modules/agent/agent.routes.ts` - ENHANCE: Add heartbeat validation endpoint
- `backend/src/models/Partner.ts` - CHECK: lastSeenAt field exists

## Implementation approach:
1. Create `useAgentHeartbeat` hook that:
   - Runs every 30s when agent is ONLINE
   - POSTs to `/agent/heartbeat` with lat/lng if available
   - Handles offline queueing
   - Auto-switches to OFFLINE after 3 consecutive failures (90s)
   
2. Create `useBackgroundLocation` hook that:
   - Uses Geolocation API with `enableHighAccuracy: true`
   - Implements battery optimization (reduce frequency when stationary)
   - Provides location to heartbeat hook

3. Integrate into CollectionAgentPortal

## Backend enhancements needed:
- Add cron job / scheduled task to auto-offline agents who miss heartbeats
- Or add validation in heartbeat endpoint to check lastSeenAt