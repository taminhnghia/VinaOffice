# Playwright E2E Test Report (V4.6.0)

- **Config:** `playwright.config.ts` & `tests/e2e/smoke.spec.ts` (asserts version `4.6.0`).
- **Pinned CI Tooling:** `.github/workflows/ci.yml` pins `@playwright/test@1.51.1` + Chromium.
- **Execution Status:** **BLOCKED** in this container (`playwright` package and browser binaries not installed locally; no live staging preview URL connected).
- **Automated Coverage Executed Instead:** **42/42 suites, 89/89 unit/contract/integration tests PASS** including cross-instance `FirestorePaymentRepository` restart recovery.
