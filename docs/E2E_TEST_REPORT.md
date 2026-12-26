# End-to-End (E2E) Test Report (V4.5.1)

- **Target Spec:** `tests/e2e/smoke.spec.ts` (updated to assert version `4.5.1`).
- **Live Staging Browser Execution Status:** **BLOCKED**
  - `playwright` package is not installed in `package.json` dependencies inside this build environment, and no live staging preview URL with real credentials is reachable from the isolated container.
- **What Was Verified Locally Instead:**
  - 39/39 unit/contract/integration suites (**84/84 tests PASS**), including `/api/health` contract, mocked Resend HTTPS transport, mocked payOS v2 REST client, atomic concurrency & rollback ledger, and `401` auth enforcement on all 6 protected V4.5.1 routes.
  - Production `vite build` completed cleanly in 4.98s.
