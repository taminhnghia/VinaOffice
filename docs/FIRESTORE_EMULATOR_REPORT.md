# Firestore Emulator Report (V4.6.0)

- **Static Lint (`npm run lint:rules`):** **PASS** (0 errors)
- **Runtime Emulator (`npm run test:rules`):** **BLOCKED** — `java` (JDK 21) is not installed in this container (`NO_JAVA`).
- **Pinned CI Tooling:** `.github/workflows/ci.yml` pins `firebase-tools@13.35.1`, `@firebase/rules-unit-testing@4.0.1`, and `vitest@2.1.8` under Temurin Java 21.
- **Config File:** `firebase.json` (port `8080`, UI `4000`, `firestore.rules`, `firestore.indexes.json`).
- **Covered Collections in `firestore.rules.test.ts`:** all 8 server-only payment collections (`paymentOrders`, `paymentEvents`, `paymentIdempotencyKeys`, `paymentTransactionReferences`, `subscriptionEntitlements`, `subscriptionHistory`, `paymentAuditLogs`, `paymentRefunds`) plus org/workspace/doc/meet/social/ERP adversarial checks.
