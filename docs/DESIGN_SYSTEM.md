# Design System — [BRAND_NAME]

## 1. Brand Personality
Trustworthy, Professional, Convenient, Modern, Accessible, Technology-driven, Patient-centric.

## 2. Color Tokens
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--color-primary` | `#FACC15` | Primary CTA buttons, active highlights, brand accents |
| `--color-primary-hover` | `#EAB308` | Hover state for primary buttons |
| `--color-primary-light` | `#FEF9C3` | Subtle badges, selected pills, soft callouts |
| `--color-heading` | `#111827` | Headings and primary dark text on yellow buttons |
| `--color-body` | `#334155` | Body copy |
| `--color-muted` | `#64748B` | Captions, metadata, secondary labels |
| `--color-bg` | `#F8FAFC` | Page canvas background |
| `--color-surface` | `#FFFFFF` | Cards, modals, drawers |
| `--color-border` | `#E2E8F0` | Hairline borders, dividers |
| `--color-success` | `#16A34A` | Verified badges, completed steps, normal status |
| `--color-error` | `#DC2626` | Validation errors, critical alerts, rejections |
| `--color-info` | `#2563EB` | Informational banners, in-transit indicators |

> **Contrast Rule**: Always use `#111827` (dark heading text) on `#FACC15` / `#EAB308` yellow buttons to exceed WCAG 2.2 AA contrast ratios.

## 3. Typography
- **Headings**: `Plus Jakarta Sans` (weights 600, 700, 800)
- **Body**: `Inter` (weights 400, 500, 600)
- **Scale**: Mobile-first fluid scale; minimum 14px–16px body text.

## 4. Layout & Spacing
- **Spacing**: 8px grid (`4px`, `8px`, `16px`, `24px`, `32px`, `48px`, `64px`).
- **Max Content Width**: `1440px` (`max-w-[1440px] mx-auto`).
- **Radius**: `12px` (`rounded-xl`) to `20px` (`rounded-[20px]`) on cards and containers.
- **Touch Targets**: Minimum `44px × 44px` on mobile interactive elements.
- **Motion**: Subtle Framer Motion transitions respecting `prefers-reduced-motion`.
- **Accessibility**: WCAG 2.2 AA, full keyboard navigation, visible focus rings, semantic landmarks.
