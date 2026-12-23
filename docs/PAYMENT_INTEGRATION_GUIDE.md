# Payment Integration Guide (V4.4.0)

- **Current Status:** `CONFIG_REQUIRED` — **zero live charges, zero auto-activated paid services, zero fake transactions.**
- **Adapter Module:** `src/services/paymentFoundationService.ts`

## Security Invariants Enforced
1. **Server-Authoritative Pricing:** Actual charges MUST be calculated on the server from `SERVER_AUTHORITATIVE_PLAN_PRICES` (frontend amounts are display-only).
2. **No Frontend Entitlement Grants:** `canGrantEntitlementFromClientCallback()` always returns `false`. Redirects like `?status=success` never unlock paid plans.
3. **Webhook Integrity:** `verifyPaymentWebhookRequest()` enforces HMAC-SHA256 signature verification (timing-safe hex compare), a `300s` replay timestamp window, and event `idempotencyKey` deduplication.
4. **Refunds & Seats:** Refunds require `status === 'paid'`, valid bounded `amountVnd`, and `approvedByAdminUid`; organization seats are validated against unique `assignedUids <= maxSeats`.

## Provider Adapters Prepared
| Provider | Required Env Vars | HMAC Webhook | Auto Refund | Status |
| --- | --- | :---: | :---: | --- |
| `payos` (VietQR VN) | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | Yes | No | `CONFIG_REQUIRED` |
| `stripe` (Global cards) | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Yes | Yes | `CONFIG_REQUIRED` |
| `manual_bank_transfer` | `MANUAL_BANK_ACCOUNT_NO`, `MANUAL_BANK_NAME`, `MANUAL_BANK_ACCOUNT_HOLDER` | No | No | `CONFIG_REQUIRED` |

## Estimated External Fees (Reference Only)
- **payOS:** Typically transaction-based VietQR fee per merchant contract (check current payOS pricing schedule).
- **Stripe:** Standard card processing percentage + fixed fee per transaction (varies by region/currency).
- **Manual Bank Transfer:** Free / bank transfer fee only; requires manual Admin CMS approval.
