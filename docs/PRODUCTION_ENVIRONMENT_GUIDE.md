# Production Environment Guide (V4.6.0)

1. Use dedicated production Firebase project (`FIREBASE_PROJECT_ID`), durable cloud storage, and separate Vercel Production environment variables.
2. Keep `DEMO_MODE=false` and `VITE_DEMO_MODE=false` on Production.
3. Keep `PAYMENT_LIVE_ENABLED=false`, `PAYMENT_OWNER_APPROVED=false`, `PAYMENT_INTEGRATION_VERIFIED=false`, `PAYMENT_DB_VERIFIED=false`, and `EMAIL_LIVE_ENABLED=false` until each corresponding one-time verification gate completes.
4. Keep `REQUIRE_AUTH_FOR_PROTECTED_APIS=true`, `REQUIRE_AUTH_FOR_UPLOAD=true`, `WS_REQUIRE_AUTH=true`, and `STORAGE_ALLOW_EPHEMERAL_FALLBACK=false`.
5. Never place private secrets inside `VITE_*` variables.
