# Production Activation Checklist — VinaOffice AI V4.5.0

Complete sequentially before promoting from **V4.5.0 Stable Release Candidate** to **Stable Production**:

1. **Git & CI Gates**
   - Push V4.5.0 commit to GitHub and confirm `.github/workflows/ci.yml` passes (`npm ci`, `typecheck`, `test`, `lint:rules`, `build`).
   - Run `ci.yml` via `workflow_dispatch` with `run_emulator_tests: true` (Java 21) and confirm all 7 adversarial suites in `firestore.rules.test.ts` pass.
2. **Vercel Preview & Production**
   - Confirm `VERCEL_GIT_COMMIT_SHA` on `https://www.vinaoffice.asia/api/health` matches GitHub `main` and `version: "4.5.0"`.
   - Confirm `ALLOWED_ORIGINS` is restricted to `https://www.vinaoffice.asia,https://vinaoffice.asia`.
3. **Staging E2E**
   - Run `npx playwright test tests/e2e/smoke.spec.ts` against staging/preview URL.
4. **Desktop Artifacts**
   - Confirm `.github/workflows/build-desktop-installers.yml` completes and SHA-256 checksums match.
5. **Commercial Services (Enable ONLY After Owner Approval)**
   - Gemini AI (`GEMINI_API_KEY`) → verify `/api/ai/status`.
   - Object Storage (R2/Firebase Storage) → test upload/download/delete across 2 accounts.
   - Upstash Redis → verify HTTP 429 rate-limit behavior.
   - Resend Email → verify DNS SPF/DKIM/DMARC before setting `EMAIL_LIVE_ENABLED=true`.
   - payOS / VietQR → test sandbox order + webhook HMAC + replay rejection before setting `PAYMENT_LIVE_ENABLED=true`.
   - Sentry → send 1 staging test event and verify secrets/emails are redacted.
