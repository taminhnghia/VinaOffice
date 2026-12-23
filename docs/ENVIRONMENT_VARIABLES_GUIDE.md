# Environment Variables Guide — VinaOffice AI V4.5.0

All variable names are listed in `.env.example` (no real secrets stored in Git).

| Group | Variables | Scope | Required Now? |
|---|---|---|---|
| Public Client | `VITE_FIREBASE_PROJECT_ID`, `VITE_ALLOWED_ORIGINS` | Browser (public) | Optional (uses `firebase-applet-config.json`) |
| AI Gateway | `GEMINI_API_KEY` | Server only | Optional (fallback/503 when absent) |
| Security / CORS | `ALLOWED_ORIGINS`, `REQUIRE_AUTH_FOR_UPLOAD` | Server only | Recommended for Production |
| Object Storage | `STORAGE_PROVIDER`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `STORAGE_PUBLIC_BASE_URL`, `STORAGE_SIGNING_SECRET` | Server only | Commercial activation |
| Rate Limit | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Server only | Commercial activation |
| VinaMeet TURN | `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL` | Server only | Optional (>6 users / strict NAT) |
| Payments | `PAYMENT_LIVE_ENABLED`, `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `MANUAL_BANK_*` | Server only | Locked (`false`) until approved |
| Email | `EMAIL_LIVE_ENABLED`, `RESEND_API_KEY`, `MAIL_FROM_ADDRESS`, `SMTP_*` | Server only | Locked (`false`) until DNS verified |
| Monitoring | `SENTRY_DSN` | Server only | Optional commercial |
| NEXO ERP | `NEXO_ERP_API_URL`, `NEXO_ERP_API_KEY`, `NEXO_ERP_WEBHOOK_SECRET` | Server only | Blocked waiting partner spec |

**Safety Rule:** Never prefix server secrets with `VITE_`. Never commit `.env` or `.env.local`.
