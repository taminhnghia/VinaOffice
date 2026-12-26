# Database Schema (V4.6.0 — Firestore)

- Blueprint synced in `firebase-blueprint.json` (39 entities/collections including all 8 V4.6.0 payment collections).
- Security rules enforced in `firestore.rules` (all 8 payment collections disallow client writes).
- Composite indexes declared in `firestore.indexes.json` for `paymentOrders`, `subscriptionHistory`, `paymentRefunds`, `paymentAuditLogs`, `paymentEvents`.
- Emulator config pinned in `firebase.json` (Firestore port `8080`, UI port `4000`).
- Customer document preservation rule: expiration transitions entitlements to `read_only_export_preserved` and NEVER deletes customer-owned documents.
