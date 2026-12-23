# VinaOffice AI V4.4.0 — Release Report

- **Target Version:** `4.4.0`
- **Baseline:** `4.3.0` (`f396e0814876fd73db585c0eea401eafb1e2eb58`)
- **Release Classification:** **Stable Release Candidate** *(NOT marked Stable Verified while Java 21 Firestore Emulator, live staging E2E, and live Vercel deployment SHA checks remain blocked/pending)*
- **Strategy:** Vercel First — Commercial Ready — No Automatic Paid Service Activation
- **Build & Runtime Date:** 2026-12-23
- **Serverless Function Budget:** `12/12` preserved (`api/_lib/aiRouteHandlers.ts` extended, zero new functions under `api/`)

## Actual Defects Discovered & Resolved
1. **Production Firebase high advisories (`firebase@13.4.0`):** Upgraded to `firebase@13.5.1` (`@firebase/firestore@4.21.0`, `@grpc/grpc-js@~1.14.7`).
2. **Unpatched `xlsx@0.18.5` high advisory:** Removed `xlsx` completely from `package.json`, installed `exceljs@4.4.0`, pinned transitive overrides (`unzipper@^0.12.5`, `uuid@^11.1.1`), and migrated all 6 source callers plus unit tests to `src/utils/safeXlsxAdapter.ts` + `src/workers/spreadsheetWorker.ts`.
3. **Stale Express `/api/health` version drift:** `server.ts` was still hardcoded to `version: '4.1.0'` and lacked non-secret `payment` and `sentry` fields. Aligned to `4.4.0` matching Vercel Serverless.
4. **Non-runnable `firestore.rules.test.ts`:** Previously exported only static `DIRTY_DOZEN_TESTS` array with zero Vitest test suites. Converted into a real runnable Vitest `@firebase/rules-unit-testing` suite (preserving `DIRTY_DOZEN_TESTS`).
5. **Eager startup `data-templates` preload (`464.34 kB`):** Static `WORKSPACE_TEMPLATES` import in `src/App.tsx` and missing `modulePreload` filter caused `data-templates` to load on startup. Extracted zero-asset `src/data/workspaceTemplateMeta.ts`, lazy-loaded `workspaceTemplates.ts`, and excluded `data-templates` from `modulePreload.resolveDependencies`.
6. **Dependency lockfile drift:** Regenerated `package-lock.json` via `npm install --package-lock-only --legacy-peer-deps` so `npm ci --dry-run` exits `0`.

## Verification Summary
| Check | Status | Result |
| --- | --- | --- |
| `npm run typecheck` | PASS | 0 TypeScript errors |
| `npm run lint:rules` | PASS | 0 Firestore Rules ESLint errors |
| `npm test` | PASS | **32/32 suites, 70/70 tests PASS** (29 baseline suites / 61 tests + 3 V4.4 suites / 9 tests) |
| `npm ci --dry-run --legacy-peer-deps` | PASS | Exit 0 |
| `npm audit --omit=dev` | IMPROVED | **9 (0 crit, 5 high, 4 mod) → 4 (0 crit, 0 high, 4 mod build-time PWA only)** |
| `npm run build` | PASS | `4.58s`, precache `23 entries (2,419.50 KiB)`, `data-templates` removed from startup `modulepreload` |
| Firestore Rules Emulator (`npm run test:rules`) | BLOCKED | Java 21 is not installed in this container |
| Playwright E2E Smoke | BLOCKED | `@playwright/test` and live `STAGING_BASE_URL` not configured here |
| Live Vercel Deployment Verification | PENDING | Must be checked against live `https://www.vinaoffice.asia/api/health` after git push |

## Preserved Product Scope
- All **75 utilities**, **35 AI routes**, **8 AI agents**, **12 template categories**, **6 application groups**, **VinaSlide Ribbon ↔ Classic**, `react-is@^19.0.0`, `esbuild@^0.28.0`, and **12/12 Vercel serverless functions** preserved without regressions.
