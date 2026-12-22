# Test Results — VinaOffice AI (V4.1 Stable Pilot)

**Executed:** 2026-12-22  
**Node:** v22.24.0 | **npm:** 10.9.9

## Dependency & Build Stability (Vercel & CI)
- **Clean `npm ci --dry-run` (with `package-lock.json`):** **PASS** (`CI_DRY_RUN_EXIT=0`, 817 packages, zero `ERESOLVE`)
- **Fresh `npm install --dry-run` (no lockfile):** **PASS** (`INSTALL_FRESH_EXIT=0`, 915 packages, zero `ERESOLVE`)
- **Key fixes:** `react-is@^19.0.0` (`19.3.1`, resolves Rolldown/Recharts build error) & `esbuild@^0.28.0` (`0.28.2`, resolves Vite 8 `ERESOLVE` on Vercel commit `2be9e16`).
- **TypeScript (`tsc --noEmit` / `lint_applet`):** **PASS — 0 errors**
- **Production Vite Build (`vite build` / `compile_applet`):** **PASS**

## Automated Unit & Contract Suite (`npm test`)
- **Result:** **PASS — 19/19 suites, 46/46 tests, 0 failures**
- **Note:** Baseline 15 suites / 40 tests + new `tests/v41_contracts.test.ts` (4 suites / 6 tests).
- **Suites covered:**
  - `tests/reliability.test.ts`: VinaSheet `FORM-01` error propagation, effective-date VN PIT tax versioning, real DOCX/XLSX/PPTX roundtrips.
  - `tests/security_storage_ai.test.ts`: Storage key traversal/checksum/quota/SigV4, RS256 Firebase ID token verification & Meet RBAC, AI Gateway non-deprecated models & citation validation.
  - `tests/v32_v40_platform.test.ts`: `authApiClient`, 35/35 AI route parity & zero wildcard CORS, HMAC signed tokens & resumable chunks, 5-scope workspace, connected objects, 8 supervised agents, 12 template categories, safe PWA guard, commercial locks, NexoERP HMAC webhook, 75 registered tools.
  - `tests/v41_contracts.test.ts`: `runtimeCapabilities` operating modes & commercial locks, `GET /api/health` (`version: "4.1.0"`, `commitSha`, `serverlessFunctionCount: 12`), base64 stripping & multimodal extraction, all 28 dispatched AI route schemas (`apex/translate`, `apex/nl2formula`, strict `503 CONFIG_REQUIRED` media/audio routes), `isAuthorizedForStorageKey` ownership checks, and `localIndexedDbStorage` strict `ownerUid` isolation + rename/move/versioning/SHA-256 integrity/JSON backup.

## Firestore Security Rules (`npm run lint:rules`)
- **Result:** **PASS — 0 errors, 0 warnings** (`eslint firestore.rules`)
- **Deployment:** **PASS** — `firestore.rules` deployed live to `ai-studio-applet-webapp-13c4d` / `ai-studio-c73b21d8-9a66-475c-af4f-5b3f774d00b5`.
- **Pending CI/manual verification:** Live emulator execution of `firestore.rules.test.ts` (Java 21) and Playwright E2E smoke via GitHub Actions `workflow_dispatch`, plus live check of `https://www.vinaoffice.asia/api/health` after pushing to `main`.
