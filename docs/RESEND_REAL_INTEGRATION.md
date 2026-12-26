# Resend HTTPS REST Email Integration (V4.5.1)

- **Adapter:** `api/_lib/emailAdapter.ts`
- **Protected Owner Test Route:** `POST /api/email/test` (requires Firebase ID token + verified email in `OWNER_ADMIN_EMAILS`).

## Capabilities Implemented
- Real HTTPS transport: `POST https://api.resend.com/emails` with `Authorization: Bearer`, `Content-Type: application/json`, `Idempotency-Key`, and 10s `AbortSignal.timeout`.
- Retry policy: retries only on HTTP `429`, `5xx`, or transient network errors (bounded `maxRetries`).
- Security controls: HTML escaping on all template variables, HTTPS-only CTA URLs (`sanitizeTrustedActionUrl`), sender domain allowlist (`EMAIL_ALLOWED_FROM_DOMAINS`), hourly per-recipient rate limit (`EMAIL_RATE_LIMIT_PER_HOUR`), idempotency cache, and masked recipient logging (`maskEmailForLog`).
- Duplicate prevention: suppresses `verify_email` and `reset_password` when `firebaseAlreadySent: true`.
- SMTP honesty: if only `SMTP_*` env vars are provided without a bundled socket library, returns explicit `SMTP_TRANSPORT_UNAVAILABLE` (`DEGRADED`).

## Verification Status
- Mocked `fetch` Resend transport, retry, allowlist, duplicate guard & rate-limit tests: **PASS** (`tests/v451_integration_defects.test.ts`).
- Live Resend DNS SPF/DKIM/DMARC & real inbox delivery: **PENDING_OWNER_SETUP**.
