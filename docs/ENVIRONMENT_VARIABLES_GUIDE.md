# VinaOffice AI V4.5.1 — Environment Variables Guide

All variable templates live in `.env.example` (zero real secrets).

## Strict Boundary Rule
- **`VITE_*` variables are PUBLIC** and compiled into client JavaScript. Never place API keys, secrets, webhook keys, or service accounts in any `VITE_*` variable.
- Server secrets MUST exist only in Vercel/server environment settings without `VITE_`.

## Groups
1. **Runtime:** `NODE_ENV`, `PORT`, `DISABLE_HMR`, `VERCEL_GIT_COMMIT_SHA`, `GIT_COMMIT_SHA`, `COMMIT_SHA`.
2. **Firebase Auth & Admin RBAC:** `FIREBASE_PROJECT_ID`, `REQUIRE_AUTH_FOR_PROTECTED_APIS=true`, `REQUIRE_AUTH_FOR_UPLOAD=true`, `WS_REQUIRE_AUTH=true`, `OWNER_ADMIN_EMAILS`.
3. **Durable Storage:** `FIREBASE_STORAGE_BUCKET`, `FIREBASE_STORAGE_SERVICE_ACCOUNT`, `STORAGE_MAX_UPLOAD_BYTES`, `STORAGE_USER_QUOTA_BYTES`, `STORAGE_ALLOW_EPHEMERAL_FALLBACK=false`.
4. **Gemini AI Gateway (Server-only):** `GEMINI_API_KEY`, optional aliases `GOOGLE_API_KEY` / `API_KEY`, `AI_DAILY_QUOTA_PER_USER`, `AI_GATEWAY_DEFAULT_TIMEOUT_MS`. *(Never use `VITE_GEMINI_API_KEY`.)*
5. **payOS Payments (Owner-controlled):** `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `PAYOS_API_BASE_URL`, `PAYOS_RETURN_URL`, `PAYOS_CANCEL_URL`, `PAYMENT_ALLOWED_REDIRECT_ORIGINS`, `PAYMENT_LIVE_ENABLED=false`, `PAYMENT_INTEGRATION_VERIFIED=false`.
6. **Stripe (Optional future):** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`.
7. **Resend Transactional Email (Owner-controlled):** `RESEND_API_KEY`, `MAIL_FROM_ADDRESS`, `EMAIL_ALLOWED_FROM_DOMAINS=vinaoffice.asia`, `EMAIL_RATE_LIMIT_PER_HOUR=10`, `EMAIL_LIVE_ENABLED=false`.
8. **Rate Limiting:** `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`.
9. **Monitoring:** `SENTRY_DSN`.
10. **Optional Add-ons (NOT required for standard Office commercial checkout):** `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL`, `VITE_TURN_URLS`, `NEXO_ERP_WEBHOOK_SECRET`.
