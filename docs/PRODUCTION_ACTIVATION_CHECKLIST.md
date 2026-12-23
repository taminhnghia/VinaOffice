# Production Activation Checklist (V4.4.0)

Use this exact sequence when moving from **V4.4.0 Stable Release Candidate** to full **Commercial Production**:

- [x] Dependency remediation completed (`0 critical, 0 high` prod advisories; `xlsx` removed, `firebase@13.5.1`, `exceljs@4.4.0` + `overrides`).
- [x] Express & Vercel `/api/health` aligned to `4.4.0` (`12/12` serverless budget preserved).
- [x] Safe spreadsheet import/export hardened (`src/utils/safeXlsxAdapter.ts` + Web Worker guard + `.xls` rejection).
- [x] Startup `data-templates` (`464.34 kB`) removed from initial HTML `modulepreload`.
- [x] Runnable Vitest Firestore Rules suite added (`firestore.rules.test.ts`).
- [x] Payment foundation & read-only Admin operational tabs added (zero auto-activation, zero fake data).
- [ ] Run `.github/workflows/ci.yml` with `run_emulator_tests: true` (Java 21 Firestore Emulator) and verify 100% pass.
- [ ] Set `STAGING_BASE_URL` and run `.github/workflows/ci.yml` with `run_e2e_smoke: true`.
- [ ] Push to GitHub, verify Vercel live `GET /api/health` returns `version: "4.4.0"` and matching `commitSha`.
- [ ] *(Optional — when ready to spend)* Configure `GEMINI_API_KEY` and test AI routes.
- [ ] *(Optional — commercial)* Configure R2/S3 storage, Upstash Redis, TURN/SFU, Resend email, Sentry DSN, and payOS/Stripe webhooks per their guides.
- [ ] Receive NexoERP live API specifications and complete HMAC staging sync test.
