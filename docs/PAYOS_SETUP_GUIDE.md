# payOS / VietQR Setup Guide — VinaOffice AI V4.5.0

Current status: **`CONFIG_REQUIRED`** (`PAYMENT_LIVE_ENABLED=false`). Zero real charges or fake transactions occur.

## Implemented Safeguards (`api/_lib/payosAdapter.ts`)
- Server-authoritative VND pricing derived from `SERVER_AUTHORITATIVE_PLAN_PRICES`.
- Canonical ASCII-sorted query string HMAC-SHA256 checksum signing & verification (`crypto.timingSafeEqual`).
- 300-second replay window and idempotency key deduplication.
- Client return-URL callbacks are **always rejected** for entitlement activation (`CLIENT_CALLBACK_FORBIDDEN`).
- Manual bank transfer reconciliation helper and renewal reminder window (`d7`, `d3`, `d1`, `expired`).

## Owner Activation Steps
1. Register a payOS merchant account and complete sandbox setup.
2. Add `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` to Vercel **Preview** env vars.
3. Verify sandbox order creation, HMAC verification, duplicate event rejection, and amount mismatch handling.
4. Only after owner approval, set `PAYMENT_LIVE_ENABLED=true` on Production.
5. **Rollback:** Set `PAYMENT_LIVE_ENABLED=false` immediately to lock live payments.
