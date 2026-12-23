# E2E Test Report (V4.4.0)

- **Overall Status:** **BLOCKED (`@playwright/test` not installed and no live `STAGING_BASE_URL` configured in this container)**
- **Spec File Updated:** `tests/e2e/smoke.spec.ts` (updated `/api/health` version assertion to `4.4.0`).

## Covered Non-Destructive Smoke Scenarios
- Homepage loads with synchronized `75` utilities count and core brand modules (`VinaMeet`, etc.).
- `GET /api/health` returns `ok: true`, `version: '4.4.0'`, zero exposed secrets.
- `GET /api/storage/status` and `GET /api/ai/status` report honest readiness metadata.
- Mobile viewport (`390×844`) and commercial lock assertions.

## How to Execute
1. Set GitHub Actions repository variable `STAGING_BASE_URL` to a staging/preview URL.
2. Dispatch `.github/workflows/ci.yml` with `run_e2e_smoke: true`.
3. Never run write/delete tests against production customer data.
