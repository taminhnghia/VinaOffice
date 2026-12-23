# Error Monitoring Setup Guide — VinaOffice AI V4.5.0

Current status: **`CONFIG_REQUIRED`** (`SENTRY_DSN` unset). No paid monitoring SDK is auto-loaded.

## Implemented Safeguards (`src/utils/monitoringAdapter.ts`)
- Bounded in-memory ring buffer (`50` events max) recording severity, category, version, and redacted context.
- Automatic scrubbing of API keys (`AIza...`, `sk-...`, `ghp_...`), Bearer tokens, email addresses, passwords, cookies, and document content keys.
- Surfaces live status inside the Admin Operations Center (`Hỗ trợ, Lỗi & Audit` tab) without exposing secrets.

## Optional Activation (Sentry)
1. Create a Sentry project (free tier: 5,000 events/month).
2. Add `SENTRY_DSN` to Vercel server env vars.
3. Send one synthetic staging event and verify PII/token redaction before enabling alerts.
4. **Rollback:** Remove `SENTRY_DSN` to return to local redacted ring buffer only.
