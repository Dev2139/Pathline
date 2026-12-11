# Role & Permission Matrix — [BRAND_NAME]

Authorization is enforced on the backend via:
1. **Portal Audience Check** (`aud` claim must match the target portal/route group).
2. **RBAC Permission Check** (`role` → `permissions[]`).
3. **Resource Ownership & Tenant Scoping** (e.g., `patientId` authorization, `laboratoryId` tenant filter, `agentId` active assignment check).

---

## 1. Roles Overview
| Role | Portal | MFA Required | Notes |
| :--- | :--- | :--- | :--- |
| `CUSTOMER` | Customer (`:3000`) | Optional | Can manage own profile, minors, and explicitly authorized adult family profiles |
| `COLLECTION_AGENT` | Agent (`:3003`) | Recommended | Phlebotomist or Specimen Courier; zero access to medical reports/histories |
| `LAB_OWNER` | Laboratory (`:3004`) | Recommended | Full tenant config, staff, settlements, analytics |
| `LAB_MANAGER` | Laboratory (`:3004`) | No | Daily lab ops, catalog, capacity, sample queues |
| `LAB_TECHNICIAN` | Laboratory (`:3004`) | No | Sample receipt, processing, result draft entry; **cannot approve/publish reports** |
| `LAB_SIGNATORY` | Laboratory (`:3004`) | Yes | Authorized clinical signatory; approves, signs, publishes, and amends reports |
| `ADMIN` | Admin (`:3001`) | **Yes** | Regional ops, dispatch, refunds, support; **cannot view medical report PDFs/results** |
| `SUPER_ADMIN` | Super Admin (`:3002`) | **Yes** | Platform config, RBAC, lab/agent onboarding, audit logs; exceptional report access requires documented reason + secondary auth + audit |

---

## 2. Capability Matrix

| Capability / Resource | Customer | Agent | Lab Tech | Lab Manager | Lab Signatory | Lab Owner | Admin | Super Admin |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Browse public catalog & labs | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Create booking & pay | ✅ (own) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| View live agent location | ✅ (active window) | ✅ (own) | ❌ | ❌ | ❌ | ❌ | ✅ (ops) | ✅ |
| Accept/reject dispatch assignment | ❌ | ✅ (own) | ❌ | ❌ | ❌ | ❌ | ✅ (reassign) | ❌ |
| Verify booking OTP & collect sample | ❌ | ✅ (assigned) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Handover / receive specimen | ❌ | ✅ (handover) | ✅ (receive) | ✅ (receive) | ❌ | ✅ | ❌ | ❌ |
| Upload/draft test results | ❌ | ❌ | ✅ (tenant) | ✅ (tenant) | ✅ (tenant) | ❌ | ❌ | ❌ |
| Approve & publish medical report | ❌ | ❌ | ❌ | ❌ | ✅ (tenant) | ❌ | ❌ | ❌ |
| Amend published report | ❌ | ❌ | ❌ | ❌ | ✅ (tenant + reason) | ❌ | ❌ | ❌ |
| View/download medical report PDF | ✅ (authorized) | ❌ | ✅ (tenant ops) | ✅ (tenant ops) | ✅ (tenant) | ❌ | ❌ | ⚠️ (break-glass audited) |
| Manage lab catalog & slots | ❌ | ❌ | ❌ | ✅ (tenant) | ❌ | ✅ (tenant) | ✅ (review) | ✅ |
| Manage lab staff & signatories | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ (tenant) | ❌ | ✅ (verify) |
| Approve/suspend labs & agents | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ (review) | ✅ |
| Process refunds | ✅ (request cancel) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ (within limit) | ✅ |
| View settlements & ledger | ❌ | ✅ (own payouts) | ❌ | ❌ | ❌ | ✅ (tenant) | ✅ (read) | ✅ (full) |
| Configure commissions, taxes, flags | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| View security & audit logs | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ (tenant) | ✅ (ops) | ✅ |
