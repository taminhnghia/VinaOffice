# Durable Payment Ledger Architecture (V4.6.0)

- **Repository Interface & Implementations:** `api/_lib/paymentRepository.ts`
  - `MemoryPaymentRepository` — strictly for isolated tests & demo sandbox; **blocked from production checkout**.
  - `FirestorePaymentRepository` — real transactional Firestore REST API v1 (`:beginTransaction`, `:commit`, `:rollback`, `:runQuery`) requiring zero extra npm packages.
- **Orchestrator:** `api/_lib/paymentStore.ts` (`PaymentLedgerStore`)
- **8 Server-Only Collections (client writes forbidden):**
  1. `paymentOrders`
  2. `paymentEvents`
  3. `paymentIdempotencyKeys` (namespaced `${ownerUid}:${operation}:${key}`)
  4. `paymentTransactionReferences` (globally unique `txRef`)
  5. `subscriptionEntitlements` (includes `grace_period`, `expired`, `retentionMode: 'read_only_export_preserved'`)
  6. `subscriptionHistory` (immutable transitions)
  7. `paymentAuditLogs` (immutable audit trail)
  8. `paymentRefunds` (persistent refund records)
- **Indexes:** `firestore.indexes.json`
- **Honesty Rule:** Env var presence alone NEVER sets `durableVerified=true`; requires explicit verified probe / `PAYMENT_DB_VERIFIED=true`.
