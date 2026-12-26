# Payment Security & Checkout Gate Verification (V4.6.0)

## 8 Mandatory Conditions Before Real Checkout Calls Provider
1. Authenticated identity (`ownerUid`)
2. Authorized organization membership (`authorizedOrgIds`)
3. Server-authoritative VND pricing (`serverTotalVnd > 0`)
4. Configured payOS credentials
5. Verified integration (`PAYMENT_INTEGRATION_VERIFIED=true`)
6. Verified durable repository (`allowsProductionPayments === true`, NEVER `MemoryPaymentRepository`)
7. Explicit owner approval (`PAYMENT_OWNER_APPROVED=true`)
8. `PAYMENT_LIVE_ENABLED=true`

## Additional Safeguards Verified by Tests (`tests/v460_durable_demo_ecosystem.test.ts`)
- **9-step checkout order:** reserve persistent pending order & account-namespaced idempotency key BEFORE calling payOS.
- **Cross-account hijack protection:** identical `idempotencyKey` from two users maps to two distinct namespaced reservations.
- **Crash/timeout protection:** ambiguous provider failures transition order to `reconciliation_required` so retries never mint duplicate provider orders.
- **Webhook correctness:** derives event identity strictly from signed payload (`payos:${orderCode}:${signedTxRef}`), rejects missing/ambiguous status, verifies `paymentLinkId` ownership, validates `VND` currency & exact amount, settles delayed retries even if checkout is paused.
- **Cancellation race protection:** separates `cancel_requested` (local intent) from `canceled` (provider confirmed); verified payment always beats delayed cancel confirmation (`RACE_WON_BY_PAYMENT`).
