# Regional Access Control & Geographical Data Isolation

## Architecture
Both Operations Admin (`REGIONAL`) and Super Admin (`GLOBAL`) authenticate into the unified `admin/` application (`localhost:3001`). The backend (`backend/src/middleware/auth.ts`) resolves `scopeType`, `assignedStates`, `assignedCities`, and `assignedPincodes` from MongoDB and embeds them into the signed JWT.

## Enforcement Rules
1. **Empty Regional Assignments Never Grant Global Access**: If a `REGIONAL` admin has empty `assignedStates`, `assignedCities`, and `assignedPincodes`, `buildRegionQuery()` returns `{ _id: null }` (zero records).
2. **State vs. City Inheritance**: Assigning a State grants access to bookings, labs, and phlebotomists in that state; assigning a City restricts access strictly to that city (e.g., Ahmedabad Admin cannot see Surat).
3. **Direct Resource ID Protection**: Single-record endpoints (`GET /bookings/:id`, `POST /bookings/:id/assign`, `POST /bookings/:id/transition`, `GET /matching-phlebotomists`, `POST /area-requests/:id/review`) invoke `isResourceInRegion()` and return `403 FORBIDDEN_REGION` if the record belongs to an unassigned region.
