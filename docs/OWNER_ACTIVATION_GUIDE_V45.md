# Owner Activation Guide — VinaOffice AI V4.5.0

Zero paid services are purchased or auto-activated. Activate services **one at a time** only when ready:

| # | Service | Monthly Free Tier / Est. Cost | Required Env Vars | Safe Kill-Switch |
|---|---|---|---|---|
| 1 | Firebase (Auth + Firestore) | Spark free; Blaze pay-as-you-go | `VITE_FIREBASE_PROJECT_ID` | Revert rules |
| 2 | Vercel (Hosting + 12 Functions) | Hobby free; Pro ~$20/mo | `ALLOWED_ORIGINS` | Instant Rollback |
| 3 | Cloudflare R2 / Firebase Storage | R2 10 GB free; ~$0.015/GB/mo | `STORAGE_PROVIDER`, `S3_*`, `STORAGE_SIGNING_SECRET` | Unset `STORAGE_PROVIDER` |
| 4 | Gemini AI Gateway | Token-based (daily server quota) | `GEMINI_API_KEY` | Unset `GEMINI_API_KEY` |
| 5 | payOS / VietQR | Per-transaction partner fee | `PAYMENT_LIVE_ENABLED`, `PAYOS_*` | `PAYMENT_LIVE_ENABLED=false` |
| 6 | Resend (Email) | 3,000 emails/mo free; ~$20/mo | `EMAIL_LIVE_ENABLED`, `RESEND_API_KEY`, `MAIL_FROM_ADDRESS` | `EMAIL_LIVE_ENABLED=false` |
| 7 | Sentry (Monitoring) | 5,000 events/mo free; ~$26/mo | `SENTRY_DSN` | Unset `SENTRY_DSN` |
| 8 | Upstash Redis (Rate Limit) | Free tier; pay-per-request | `UPSTASH_REDIS_*` | Unset `UPSTASH_REDIS_*` |
| 9 | TURN / LiveKit (VinaMeet) | Relay bandwidth usage | `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL` | Unset `TURN_*` |
| 10 | NEXO ERP (Webhook HMAC) | Partner enterprise contract | `NEXO_ERP_*` | Rotate webhook secret |

Refer to `docs/PAYOS_SETUP_GUIDE.md`, `docs/EMAIL_SETUP_GUIDE.md`, `docs/CLOUD_STORAGE_SETUP.md`, and `docs/MONITORING_SETUP_GUIDE.md` for step-by-step staging tests.
