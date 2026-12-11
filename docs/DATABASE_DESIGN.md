# Database Design — [BRAND_NAME] (MongoDB + Mongoose)

## 1. Design Principles
- **Monetary Values**: Stored exclusively as **integer paise** (`100` paise = ₹1), never floating-point numbers.
- **Tenant Isolation**: Laboratory-owned entities (`LaboratoryBranch`, `LaboratoryStaff`, `LabTestOffering`, `CollectionSlot`, `FulfillmentGroup`, `Specimen`, `Report`, `Settlement`) carry `laboratoryId` and compound tenant indexes.
- **ACID Transactions**: MongoDB Replica Set enables multi-document transactions for slot reservation → booking creation → ledger entries → payment confirmation.
- **Soft Deletion & Retention**: Clinical and financial records (`Booking`, `Specimen`, `Report`, `LedgerEntry`, `AuditLog`) are never hard-deleted; `deletedAt` + explicit retention policies apply.
- **TTL Indexes**: `Session` (refresh expiry), `SlotReservation` (`expiresAt`), OTP records, and transient `Notification` delivery logs use MongoDB TTL indexes.

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Session : has
    User ||--o{ Patient : manages
    Patient ||--o{ PatientAuthorization : grants
    User ||--o{ Address : saves
    User ||--o{ Consent : gives

    Laboratory ||--|{ LaboratoryBranch : operates
    Laboratory ||--|{ LaboratoryStaff : employs
    Laboratory ||--|{ Accreditation : holds
    Laboratory ||--|{ LabTestOffering : offers
    Laboratory ||--|{ HealthPackage : bundles

    TestCategory ||--|{ Test : categorizes
    Test ||--|{ TestParameter : contains
    Test ||--o{ LabTestOffering : priced_by

    ServiceZone ||--o{ LaboratoryBranch : covers
    ServiceZone ||--o{ CollectionAgent : assigned_to
    CollectionAgent ||--o{ AgentQualification : holds
    CollectionAgent ||--o{ AgentAvailability : schedules
    CollectionAgent ||--o| AgentLocation : streams

    LaboratoryBranch ||--o{ CollectionSlot : opens
    CollectionSlot ||--o{ SlotReservation : locks

    User ||--o| Cart : owns
    User ||--|{ Booking : places
    Booking ||--|{ BookingItem : contains
    Booking ||--|{ FulfillmentGroup : splits_into
    FulfillmentGroup ||--o{ AgentAssignment : dispatches
    FulfillmentGroup ||--|{ Specimen : collects
    Specimen ||--|{ CustodyEvent : tracks
    FulfillmentGroup ||--o{ Report : produces
    Report ||--|{ ReportVersion : versions
    Report ||--o{ ReportAccessLog : audits

    Booking ||--o{ Payment : settles
    Payment ||--o{ Refund : reverses
    Booking ||--o{ Invoice : bills
    FulfillmentGroup ||--o{ LedgerEntry : records
    Laboratory ||--o{ Settlement : receives
    Laboratory ||--o{ CommissionRule : governed_by
    Coupon ||--o{ CouponRedemption : applied_via
```

---

## 3. Core Collections & Indexes Summary

| Collection | Key Fields | Critical Indexes |
| :--- | :--- | :--- |
| `User` | `phone`, `email`, `passwordHash`, `roles[]`, `mfaEnabled`, `status` | `{ phone: 1 }` unique sparse, `{ email: 1 }` unique sparse |
| `Patient` | `ownerUserId`, `fullName`, `dob`, `gender`, `relationship`, `isMinor` | `{ ownerUserId: 1, deletedAt: 1 }` |
| `PatientAuthorization` | `patientId`, `granteeUserId`, `scope[]`, `status`, `expiresAt` | `{ patientId: 1, granteeUserId: 1 }` unique |
| `Address` | `userId`, `label`, `line1`, `city`, `pincode`, `geoLocation` (GeoJSON Point) | `{ userId: 1 }`, `{ geoLocation: "2dsphere" }`, `{ pincode: 1 }` |
| `Consent` | `userId`, `purpose`, `version`, `granted`, `ipHash`, `timestamp` | `{ userId: 1, purpose: 1, timestamp: -1 }` |
| `Role` / `Permission` | `code`, `portal`, `permissions[]` | `{ code: 1, portal: 1 }` unique |
| `Session` | `userId`, `portal`, `refreshTokenHash`, `deviceInfo`, `expiresAt`, `revokedAt` | `{ expiresAt: 1 }` TTL, `{ userId: 1, portal: 1 }` |
| `Laboratory` | `name`, `slug`, `cinOrRegNo`, `verificationStatus`, `isActive` | `{ slug: 1 }` unique, `{ verificationStatus: 1 }` |
| `LaboratoryBranch` | `laboratoryId`, `name`, `address`, `pincodes[]`, `geoLocation`, `operatingHours` | `{ laboratoryId: 1 }`, `{ pincodes: 1 }`, `{ geoLocation: "2dsphere" }` |
| `LaboratoryStaff` | `laboratoryId`, `branchIds[]`, `userId`, `labRole`, `isSignatory` | `{ laboratoryId: 1, userId: 1 }` unique |
| `Accreditation` | `laboratoryId`, `body` (NABL/CAP/ISO), `certificateNo`, `validUntil`, `verified` | `{ laboratoryId: 1, verified: 1 }` |
| `CollectionAgent` | `userId`, `agentType` (PHLEBOTOMIST/COURIER), `approvalStatus`, `serviceZones[]` | `{ userId: 1 }` unique, `{ serviceZones: 1, approvalStatus: 1 }` |
| `AgentLocation` | `agentId`, `geoLocation`, `heading`, `updatedAt` | `{ agentId: 1 }` unique, `{ geoLocation: "2dsphere" }`, `{ updatedAt: 1 }` TTL (1h) |
| `ServiceZone` | `city`, `state`, `pincodes[]`, `polygon`, `isActive` | `{ pincodes: 1 }`, `{ city: 1, isActive: 1 }` |
| `TestCategory` | `name`, `slug`, `displayOrder`, `isActive` | `{ slug: 1 }` unique |
| `Test` | `name`, `slug`, `aliases[]`, `categoryId`, `sampleType`, `fastingRequired`, `clinicalReviewed` | `{ slug: 1 }` unique, text index on `name, aliases` |
| `TestParameter` | `testId`, `name`, `unit`, `loincCode` | `{ testId: 1 }` |
| `LabTestOffering` | `laboratoryId`, `testId`, `mrpPaise`, `offerPricePaise`, `turnaroundHours`, `homeCollection` | `{ laboratoryId: 1, testId: 1 }` unique, `{ testId: 1, offerPricePaise: 1 }` |
| `HealthPackage` | `laboratoryId`, `name`, `slug`, `testIds[]`, `mrpPaise`, `offerPricePaise` | `{ slug: 1 }` unique, `{ laboratoryId: 1 }` |
| `CollectionSlot` | `laboratoryId`, `branchId`, `date`, `startTime`, `endTime`, `capacity`, `bookedCount` | `{ branchId: 1, date: 1, startTime: 1 }` unique |
| `SlotReservation` | `slotId`, `userId`, `cartId`, `expiresAt` | `{ expiresAt: 1 }` TTL, `{ slotId: 1, userId: 1 }` |
| `Cart` | `userId`, `items[]`, `couponCode`, `updatedAt` | `{ userId: 1 }` unique |
| `Booking` | `bookingNumber`, `userId`, `status`, `totalPaise`, `idempotencyKey` | `{ bookingNumber: 1 }` unique, `{ userId: 1, createdAt: -1 }`, `{ idempotencyKey: 1 }` unique |
| `BookingItem` | `bookingId`, `fulfillmentGroupId`, `patientId`, `offeringId`, `pricePaise`, `status` | `{ bookingId: 1 }`, `{ fulfillmentGroupId: 1 }` |
| `FulfillmentGroup` | `bookingId`, `laboratoryId`, `branchId`, `patientId`, `slotId`, `status` | `{ bookingId: 1 }`, `{ laboratoryId: 1, status: 1 }` |
| `AgentAssignment` | `fulfillmentGroupId`, `agentId`, `status`, `assignedBy`, `otpHash` | `{ fulfillmentGroupId: 1 }`, `{ agentId: 1, status: 1 }` |
| `Specimen` | `specimenCode` (Barcode/QR), `fulfillmentGroupId`, `laboratoryId`, `patientId`, `sampleType`, `status` | `{ specimenCode: 1 }` unique, `{ laboratoryId: 1, status: 1 }` |
| `CustodyEvent` | `specimenId`, `actorId`, `actorRole`, `eventType`, `temperatureC`, `condition`, `timestamp` | `{ specimenId: 1, timestamp: 1 }` |
| `Report` | `fulfillmentGroupId`, `laboratoryId`, `patientId`, `currentVersion`, `status`, `publishedAt` | `{ fulfillmentGroupId: 1 }`, `{ patientId: 1, status: 1 }`, `{ laboratoryId: 1 }` |
| `ReportVersion` | `reportId`, `versionNumber`, `storageKey`, `sha256Checksum`, `signatoryId`, `approvedAt`, `amendmentReason` | `{ reportId: 1, versionNumber: 1 }` unique |
| `ReportAccessLog` | `reportId`, `actorId`, `actorRole`, `action`, `ipHash`, `timestamp` | `{ reportId: 1, timestamp: -1 }` |
| `Prescription` | `userId`, `storageKey`, `status`, `reviewedBy`, `extractedTests[]` | `{ userId: 1, createdAt: -1 }` |
| `Payment` | `bookingId`, `gateway`, `gatewayOrderId`, `gatewayPaymentId`, `amountPaise`, `status` | `{ gatewayOrderId: 1 }` unique, `{ bookingId: 1 }` |
| `Refund` | `paymentId`, `bookingId`, `amountPaise`, `reason`, `status`, `gatewayRefundId` | `{ paymentId: 1 }`, `{ bookingId: 1 }` |
| `Invoice` | `invoiceNumber`, `bookingId`, `subtotalPaise`, `taxPaise`, `totalPaise` | `{ invoiceNumber: 1 }` unique, `{ bookingId: 1 }` |
| `LedgerEntry` | `entityType`, `entityId`, `bookingId`, `entryType`, `amountPaise`, `direction` (DEBIT/CREDIT) | `{ bookingId: 1 }`, `{ entityType: 1, entityId: 1, createdAt: -1 }` |
| `Settlement` | `laboratoryId`, `periodStart`, `periodEnd`, `grossPaise`, `commissionPaise`, `netPaise`, `status` | `{ laboratoryId: 1, periodEnd: -1 }` |
| `CommissionRule` | `laboratoryId` (nullable default), `percentBps`, `flatPaise`, `effectiveFrom` | `{ laboratoryId: 1, effectiveFrom: -1 }` |
| `Coupon` / `CouponRedemption` | `code`, `discountType`, `value`, `maxDiscountPaise`, `validUntil` | `{ code: 1 }` unique |
| `Review` | `bookingId`, `laboratoryId`, `userId`, `rating`, `comment`, `verifiedBooking` | `{ laboratoryId: 1, createdAt: -1 }` |
| `Notification` | `userId`, `channel`, `eventType`, `status`, `dedupKey` | `{ dedupKey: 1 }` unique sparse, `{ userId: 1, createdAt: -1 }` |
| `SupportTicket` | `ticketNumber`, `userId`, `bookingId`, `category`, `status`, `assignedTo` | `{ ticketNumber: 1 }` unique, `{ status: 1 }` |
| `AuditLog` | `correlationId`, `actorId`, `actorRole`, `portal`, `action`, `resourceType`, `resourceId`, `prevState`, `newState`, `timestamp` | `{ resourceType: 1, resourceId: 1, timestamp: -1 }`, `{ actorId: 1, timestamp: -1 }` |
| `PlatformSetting` / `FeatureFlag` | `key`, `value`, `scope`, `updatedBy` | `{ key: 1 }` unique |
