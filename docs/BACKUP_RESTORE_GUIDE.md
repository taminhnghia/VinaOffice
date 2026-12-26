# Backup & Restore Guide (V4.6.0)

1. **User Local Data (IndexedDB Vault V3):** Export JSON/file backups directly from VinaDrive Local Backup; migrations NEVER delete local IndexedDB records.
2. **Firestore Database:** Enable scheduled managed Firestore exports to a separate backup bucket before commercial Go-Live.
3. **Payment Ledger Recovery:** All 8 collections (`paymentOrders`, `paymentEvents`, `paymentIdempotencyKeys`, `paymentTransactionReferences`, `subscriptionEntitlements`, `subscriptionHistory`, `paymentAuditLogs`, `paymentRefunds`) are reconstructible and audited; never hard-delete audit logs or refund records.
4. **Master Data Restore:** Re-run `node scripts/seed-master-data.mjs --target=production-init` (strictly non-destructive and idempotent).
