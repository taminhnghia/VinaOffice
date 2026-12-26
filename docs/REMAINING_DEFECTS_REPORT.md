# VinaOffice AI V4.5.1 — Defect Closure & Remaining Issues Report

## Closed Defects (Fixed & Verified in V4.5.1)
1. **Server-side `VITE_GEMINI_API_KEY` fallback** (`api/ai/bilingual-contract.ts`, `api/ai/transcribe.ts`, `api/ai/tts.ts`, `api/ai/tts-stream.ts`): Removed completely so secret API keys never rely on a public `VITE_` prefix.
2. **Incomplete `.env.example`**: Restored all missing runtime env keys (`FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_STORAGE_SERVICE_ACCOUNT`, `OWNER_ADMIN_EMAILS`, `PAYOS_API_BASE_URL`, `PAYOS_RETURN_URL`, `PAYOS_CANCEL_URL`, `PAYMENT_INTEGRATION_VERIFIED`, `EMAIL_ALLOWED_FROM_DOMAINS`, `EMAIL_RATE_LIMIT_PER_HOUR`, `AI_DAILY_QUOTA_PER_USER`, `AI_GATEWAY_DEFAULT_TIMEOUT_MS`, `GOOGLE_API_KEY`, etc.).
3. **`emailAdapter.ts` always returned `CONFIG_REQUIRED`**: Replaced with real Resend HTTPS REST API transport (`POST https://api.resend.com/emails`), `Idempotency-Key`, retries on `429`/`5xx`, sender domain allowlist, HTTPS-only URL sanitizer, hourly per-recipient rate limit, Firebase duplicate suppression, redacted recipient logging, and honest `SMTP_TRANSPORT_UNAVAILABLE`.
4. **`payosAdapter.ts` falsely mapped `PAYMENT_LIVE_ENABLED=true` to `sandbox_ready`**: Replaced with explicit 8-state readiness machine (`PAYMENT_LIVE_ENABLED=true` without `PAYMENT_INTEGRATION_VERIFIED=true` stays `CONFIGURED`, never `LIVE_ENABLED`/`sandbox_ready`).
5. **Optional `TURN` erroneously blocked standard Office `commercialReady`**: Introduced `evaluateCommercialReadiness()` in `api/_lib/readinessState.ts` so `TURN/LiveKit` and `NEXO ERP` are optional add-ons.
6. **Non-atomic / single-Set payment idempotency**: Added `api/_lib/paymentStore.ts` (`PaymentLedgerStore`) with mutex serialization, unique `orderCode`/`eventKey`, `usedTxRefs` protection, rollback on partial failure (preventing events from locking permanently without granting entitlement), manual reconciliation, refunds, and audit logs.
7. **Missing Firestore rules for payment ledger collections**: Added server-only rules (`allow write: if false`) for `/paymentOrders`, `/paymentEvents`, `/subscriptionEntitlements`, and `/paymentAuditLogs` plus expanded adversarial tests in `firestore.rules.test.ts`.
8. **Missing protected API routes for email test, checkout, orders, cancel, payOS webhook, reconcile, diagnostics**: Wired inside `api/_lib/aiRouteHandlers.ts` + `vercel.json` rewrites while preserving the exact **12/12 Vercel serverless functions budget**.

## Open Blockers / Remaining Limitations
1. **Cross-instance serverless payment durability**: `PaymentLedgerStore` currently uses atomic in-process memory (`memory_ledger`) when no service-account Firestore REST binding is active. Durable cross-instance Firestore persistence is required before live paid traffic.
2. **Firestore Emulator Runtime (`BLOCKED`)**: `java` (JDK 21) is absent in the build environment; static lint passes, runtime rule evaluation awaits CI/local JDK 21 run.
3. **Playwright Staging E2E (`BLOCKED`)**: Browser binary & Playwright test runner are not installed in this container.
4. **3 Moderate Build-Time npm Audit Items**: Transitive `glob` → `workbox-build` → `vite-plugin-pwa` (0 Critical, 0 High). Avoid `npm audit fix --force` to preserve Vite 8 compatibility.
5. **Live Owner Keys Required**: Resend, payOS, Upstash Redis, durable cloud storage, and Sentry are not configured yet (strictly owner-controlled).
