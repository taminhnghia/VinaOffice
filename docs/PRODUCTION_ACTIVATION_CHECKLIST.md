# Production Activation Checklist (V4.5.1 — Owner-Controlled)

Do NOT switch from `STABLE_RELEASE_CANDIDATE` to `COMMERCIAL_LIVE` until every gate below is checked with real evidence:

- [ ] Push V4.5.1 to GitHub and verify CI passes (typecheck, rules lint, 84+ tests, Vite build).
- [ ] Run Java 21 Firestore Emulator tests (`npm run test:rules`) and confirm 100% PASS.
- [ ] Run Playwright E2E against live staging preview deployment.
- [ ] Configure `OWNER_ADMIN_EMAILS`, `FIREBASE_PROJECT_ID`, `REQUIRE_AUTH_FOR_PROTECTED_APIS=true`.
- [ ] Configure durable cloud storage and confirm `/api/storage/status` reports `durable: true`.
- [ ] Configure Upstash Redis (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`).
- [ ] Configure `GEMINI_API_KEY` (server-only — never `VITE_GEMINI_API_KEY`).
- [ ] Configure Resend (`RESEND_API_KEY`, `MAIL_FROM_ADDRESS`), verify SPF/DKIM/DMARC, test via owner-only `POST /api/email/test`, then set `EMAIL_LIVE_ENABLED=true`.
- [ ] Configure payOS sandbox/live keys, test checkout + webhook HMAC + duplicate replay + refund on staging, upgrade payment ledger persistence to cross-instance Firestore, then set `PAYMENT_INTEGRATION_VERIFIED=true` and `PAYMENT_LIVE_ENABLED=true`.
- [ ] Verify `/api/health` on `https://www.vinaoffice.asia/api/health` matches `version: "4.5.1"` and exact GitHub commit SHA.
- [ ] Verify optional add-ons (`TURN/LiveKit`, `NEXO ERP`, `Sentry`) only if needed for enterprise customers.
