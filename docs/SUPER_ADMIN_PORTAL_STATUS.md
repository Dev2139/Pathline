# Super Admin Portal Status (`super-admin/`, `localhost:3002`)

**Last Updated**: 2026-12-10  
**Scope**: High-Security Super Admin Governance Portal

## Implemented
- **Privileged Authentication & MFA**: Split-screen Super Admin login + mandatory MFA (no public registration).
- **Executive Dashboard (`/dashboard`)**: Gross Booking Value vs. Net Platform Revenue, serviceable coverage, pending approvals, city performance chart, top partner labs, and recent immutable audit events.
- **Admins & Roles (`/admins`)**: List administrators, create new Admin/Super Admin accounts, suspend/restore accounts (with self-suspension guard), and view role permission matrix.
- **Marketplace Approvals (`/approvals`)**: Approve or suspend partner laboratories and collection professionals.
- **Locations & Finance (`/locations`, `/finance`)**: Manage serviceable cities, approve laboratory settlements, and view platform coupons.
- **System Governance (`/audit-logs`, `/feature-flags`, `/system-health`)**: Immutable audit log viewer, live feature flag toggles, and backend/MongoDB health & readiness status.
