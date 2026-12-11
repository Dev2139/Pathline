# Customer Portal Redesign Status (`customer/`)

**Last Updated**: 2026-12-10  
**Scope**: Complete Customer Portal UI/UX Redesign (`localhost:3000`)

## Completed
- **Brand & Design System**: Yellow-based brand identity (`#FFCC00`, `#F5B800`, `#A16207`, `#FFF4C2`, `#FFF9E5`, `#101828`, `#344054`, `#667085`, `#F8FAFC`), `Plus Jakarta Sans` + `Inter`, 8px spacing, `prefers-reduced-motion` support, configured `Pathline Diagnostics` identity (removing `[BRAND_NAME]`).
- **Generated Healthcare Imagery**: `hero-home-collection.jpg`, `partner-lab-modern.jpg`, `health-package-wellness.jpg` in `customer/src/assets/images/`.
- **Navigation & Global UX**: Announcement bar, sticky header, Zomato/BookMyShow-style `LocationSelectorModal`, debounced `SearchAutocomplete`, secondary nav, mobile drawer, sticky mobile bottom nav, and dark charcoal 4-column `Footer`.
- **All Customer Pages Implemented**:
  - `/` (19-section marketplace homepage)
  - `/login`, `/register`, `/forgot-password` (split-screen OTP auth)
  - `/tests`, `/tests/:slug`, `/categories/:slug`
  - `/packages`, `/packages/:slug`
  - `/labs`, `/labs/:slug`
  - `/compare`, `/search`, `/offers`
  - `/cart`, `/checkout` (5-step flow + confirmation), `/booking-success/:id`, `/track/:id`
  - `/prescription/upload`
  - `/account` & all subpages (`profile`, `patients`, `addresses`, `bookings`, `bookings/:id`, `reports`, `reports/:id`, `payments`, `notifications`, `settings`, `privacy`)
  - `/support`, `/support/tickets`, `/about`, `/contact`, `/faq`, `/privacy-policy`, `/terms`, `/refund-policy`, `/cancellation-policy`
- **API Requirements Documented**: See `docs/CUSTOMER_API_REQUIREMENTS.md`.

## Pending / Blockers
- **Backend Endpoints**: Catalog, Auth, Cart, Checkout, Tracking, and Reports endpoints are pending in `backend/`; `customer/` uses `import.meta.env.DEV`-gated fixtures (`devFixtures.ts`) for UI demonstration.
- **Browser Visual QA**: Blocked earlier because Chrome remote debugging (`chrome://inspect/#remote-debugging`) was not enabled on the host and port `3000` was occupied by an external `node` process (`PID 3212`).
