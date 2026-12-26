# payOS v2 Real Server-Side Integration (V4.5.1)

- **Adapter:** `api/_lib/payosAdapter.ts`
- **Atomic Ledger:** `api/_lib/paymentStore.ts`
- **Dispatched Routes (12/12 budget preserved):**
  - `POST /api/payments/checkout` (authenticated)
  - `GET /api/payments/orders` (authenticated, owner-only)
  - `POST /api/payments/orders/cancel` (authenticated, owner-only)
  - `POST /api/payments/webhook/payos` (HMAC-SHA256 checksum verified)
  - `POST /api/payments/reconcile` (authenticated, owner/admin allowlist only)

## State Machine Guarantee
- Missing keys → `NOT_CONFIGURED`
- Keys present, `PAYMENT_LIVE_ENABLED=false`, unverified → `LIVE_LOCKED`
- Keys present, `PAYMENT_LIVE_ENABLED=true`, `PAYMENT_INTEGRATION_VERIFIED=false` → `CONFIGURED` (never claims `sandbox_ready` or `LIVE_ENABLED`)
- Keys present, `PAYMENT_LIVE_ENABLED=true`, `PAYMENT_INTEGRATION_VERIFIED=true` → `LIVE_ENABLED`

## Security & Idempotency Guarantees
- Server-authoritative VND pricing (`SERVER_AUTHORITATIVE_PLAN_PRICES`).
- HTTPS redirect origin allowlist (`PAYMENT_ALLOWED_REDIRECT_ORIGINS`).
- ASCII-sorted HMAC-SHA256 signature verification via `crypto.timingSafeEqual` + replay skew guard (300s).
- Atomic serialized ledger prevents concurrent double-activation, double-extension, `TX_REF_ALREADY_USED`, and `AMOUNT_MISMATCH`.
- Partial failure mid-commit rolls back order status & txRef reservation and marks event `failed` (retryable) so events are never permanently swallowed.
- Client return-URL callbacks NEVER grant entitlements.

## Verification Status
- Mocked `fetch` payOS v2 contract & concurrency tests: **PASS** (`tests/v451_integration_defects.test.ts`).
- Live payOS sandbox/production transaction: **PENDING_OWNER_CREDENTIALS**.
