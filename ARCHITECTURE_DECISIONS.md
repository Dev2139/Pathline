# Architecture Decisions — [BRAND_NAME]

## ADR-001: Workspace Root as Monorepo Root
- **Context**: The prompt illustrates `diagnostic-marketplace/` containing `customer/`, `admin/`, `backend/`, `packages/`, etc. The active workspace `c:\Users\Dev\OneDrive\Desktop\pathline` is an empty directory.
- **Decision**: Place the monorepo root directly inside `c:\Users\Dev\OneDrive\Desktop\pathline` rather than nesting an extra `diagnostic-marketplace/` subfolder.
- **Consequence**: Cleaner paths, immediate IDE/workspace alignment, and identical internal structure (`customer/`, `admin/`, `super-admin/`, `collection-agent/`, `laboratory/`, `backend/`, `packages/`, `infrastructure/`, `scripts/`, `docs/`).

## ADR-002: Package Scopes & Dependency Boundaries
- **Decision**: Name shared workspace packages `@pathline/shared-types`, `@pathline/validation`, `@pathline/api-client`, and `@pathline/shared-ui`. Frontend applications may only import from `@pathline/*` packages and never from sibling frontend applications or `backend/`.
- **Consequence**: Enforces strict module boundaries and enables independent builds per portal.

## ADR-003: Brand Configurability (`[BRAND_NAME]`)
- **Decision**: Centralize brand name (`[BRAND_NAME]`), support contact, legal entity details, and theme tokens in `@pathline/shared-types` (backed by environment variables) so rebranding requires zero component rewrites.

## ADR-004: Integer Paise for All Monetary Fields
- **Decision**: Store and compute all prices, taxes, discounts, commissions, and ledger amounts in integer paise (`100` paise = ₹1).
- **Consequence**: Eliminates IEEE-754 floating-point rounding discrepancies in financial reconciliation.

## ADR-005: Separate Auth Audiences per Portal
- **Decision**: Each portal (`customer`, `agent`, `laboratory`, `admin`, `super-admin`) uses a distinct JWT `aud` claim and isolated token/cookie scope, preventing cross-portal privilege confusion.

## ADR-006: Unified `admin/` Frontend for Operations Admin & Super Admin
- **Decision**: Consolidate `admin/` and `super-admin/` into a single frontend application (`admin/`, `localhost:3001`) where Operations Admin and Super Admin are distinguished by their authenticated credentials (`portalScope: 'admin' | 'super-admin'` and granular `permissions[]`).
- **Security**: Backend routes under `/api/v1/super-admin/*` continue to strictly enforce `authenticatePortal(['super-admin'])`, returning `403 FORBIDDEN_PORTAL` if an Operations Admin token attempts to call Super Admin endpoints.
