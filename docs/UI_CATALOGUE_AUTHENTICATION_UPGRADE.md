# Pathline Diagnostics — UI, Catalogue Intelligence & Authentication Upgrade

_Last updated: 2026-12-25_

## 1. Repository Architecture Discovered
- **Monorepo (`pnpm` workspace):**
  - `backend/` — Express + TypeScript + Mongoose + MongoDB Atlas (`pathline`)
  - `customer/` — React + Vite + Tailwind + TanStack Query (hosts Customer, Collection Agent, Admin, Super Admin, and Lab portals via `RoleWorkspacePortal`)
  - `packages/admin-portal`, `packages/lab-portal`, `packages/shared-ui`, `packages/shared-types`, `packages/validation`, `packages/api-client`
- **Centralized SMS Provider:** `backend/src/services/sms/BhashSMSProvider.ts`, `SMSTemplateRegistry.ts`, `SMSTemplateRenderer.ts`, `OTPService.ts`, `customerOtp.ts`.

## 2. Root Cause — Duplicate `ahmedabad` / `Ahmedabad` Location Display
- **Exact root cause:** The `cities` collection contained two records:
  1. `{ _id: "6b1a403b23c2bb4425e9b89c", slug: "ahmedabad", name: "Ahmedabad", state: "Gujarat", isPopular: true }` (legitimate)
  2. `{ _id: "6b2d9369ffd4948649575175", slug: "ahmedabad-maharashtra", name: "ahmedabad", district: "Ahmedabad", state: "Maharashtra", isPopular: false }` (rogue record created earlier when a PIN form was submitted while `State: Maharashtra` was active).
- **Fix applied:**
  1. Migrated any linked `serviceareas` to the legitimate `Ahmedabad, Gujarat` record and deleted the rogue `ahmedabad-maharashtra` city document in live MongoDB.
  2. Updated `customer/src/components/location/AllCities.tsx` to defensively deduplicate by lowercase `name|state` and suppress redundant subtitles when `district.toLowerCase() === name.toLowerCase()`.

## 3. UI & Navigation Improvements Completed
- **Profile / Logout Dropdown:** Replaced directly visible `Logout` button in `customer/src/components/navigation/Header.tsx` with a circular initials/avatar dropdown containing **My Profile** and **Logout** (click-outside + Escape dismissal + `z-[80]`).
- **Removed `Help & Support` from desktop navbar** (`Header.tsx`).
- **Scroll Lock & Backdrop Blur:** Applied globally to `SideDrawer` (`packages/shared-ui/src/enterprise.tsx`) and `PrescriptionUploadModal` (`customer/src/components/homepage/PrescriptionUploadModal.tsx`).
- **Hero Auto-Scroll:** Preloaded `slide.image.src` in `HeroCarousel.tsx` and stabilized `4500ms` autoplay interval.
- **Hero Quick Access Rail:** Reordered to `Home Collection` first, replaced `Popular Tests` with `Upload Prescription` (PDF/Image/Camera modal routed to regional admin), replaced generic message bubble with official `WhatsAppIcon` SVG, and added territory-dynamic phone/WhatsApp routing (`customer/src/config/brand.ts`).
- **Popular Tests Cards:** Tightened padding/whitespace and changed footer to compact `Book Now →` button matching Health Packages cards.
- **Premium Recommendation Ribbon:** Created reusable `customer/src/components/common/RecommendationRibbon.tsx` supporting:
  - `RECOMMENDED` (black `#111827` / `#303030` + gold `#D4AF37`)
  - `MOST_BOOKED` (emerald `#064E3B` / `#047857` + `#34D399`)
  - `BEST_CHOICE` (gold `#926B00` / `#C99A06` + `#FFE082`)
  - Subtle shimmer animation respecting `prefers-reduced-motion` (`motion-safe:animate-[shimmer_3.2s_infinite]`).
- **Customer Dashboard:** Upgraded `customer/src/layouts/AccountLayout.tsx` to use the same `EnterpriseShell` (`admin-modern`) layout as Admin and Phlebo portals.

## 4. Database-Driven Catalogue Intelligence
- **Service created:** `backend/src/services/catalogueIntelligenceService.ts`
  - Calculates `RECOMMENDED` (admin flags + expiry), `MOST_BOOKED` (real MongoDB aggregation excluding cancelled/failed/refunded bookings, configurable window 7/30/90 days & threshold), and `BEST_CHOICE` (distinct test count + real savings %).
  - Conflict priority order: `RECOMMENDED` > `MOST_BOOKED` > `BEST_CHOICE` (configurable).
  - Live DB currently has **4 bookings** total — below the default `minBookingThreshold: 5`, so `Most Booked` honestly stays hidden until genuine booking volume reaches the threshold (zero fabricated counts).

## 5. BHASH SMS — All 11 Approved DLT Template Mappings
All template IDs are stored strictly as **strings** (never JavaScript `Number`):
| Key | DLT Template ID |
| --- | --- |
| `SAMPLE_DROP_OTP` | `1777179748968523192` |
| `SAMPLE_PICK_OTP` | `1777179751617492491` |
| `REPORT_DELIVERY` | `1777179751625148888` |
| `BOOKING_CANCELLATION` | `1777179751631838603` |
| `COLLECTION_RESCHEDULED` | `1777179751641225286` |
| `REPORT_REMINDER` | `1777179757674843182` |
| `BOOKING_CONFIRMATION` | `1777179757720002951` |
| `PHLEBO_ASSIGNMENT` | `1777179757761302504` |
| `SIGNUP_OTP` | `1777179803123926550` |
| `SIGNIN_OTP` | `1777179803129637106` |
| `FORGOT_PASSWORD_OTP` | `1777179803134834373` |

## 6. Reusable OTP Verification UI
- Created `customer/src/components/auth/OtpVerificationCard.tsx` with official Pathline Cloudinary logo, 6-digit OTP boxes, auto-focus, paste support, numeric keyboard, `one-time-code` autofill, 5-minute expiry countdown, 60-second resend cooldown, attempts remaining display, and accessible errors.

## 7. Remaining External / Environment Requirements
- **Live SMS delivery:** Requires `SMS_ENABLED=true`, `SMS_TEST_MODE=false`, `BHASH_PASSWORD`, `DLT_PE_ID=1701179706981815201`, and HTTPS `BHASH_SMS_API_URL` configured in Render.
- **Controlled test accounts note:** Checking live MongoDB `users` showed `hardik@gmail.com`, `dev@gmail.com`, and `rutvik@gmail.com` do not currently exist in the database. Existing active accounts are:
  - `uttarakhand.admin@pathlinehealth.in` (`REGIONAL_ADMIN` — Uttarakhand)
  - `ops.admin@pathlinehealth.in` (`REGIONAL_ADMIN` — Maharashtra & Gujarat)
  - `jahnav@gmail.com` (`COLLECTION_AGENT` — Gujarat)
  - `uk.phlebo@pathlinehealth.in` (`COLLECTION_AGENT` — Uttarakhand)
- **Production verification:** Live handset SMS delivery cannot be confirmed from this local sandbox without active production `BHASH_PASSWORD` and `SMS_ENABLED=true` on Render.
