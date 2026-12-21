# Test Results — VinaOffice AI (V4.0)

**Executed:** 2026-12-21  
**Node:** v22.24.0 | **npm:** 10.9.9

## Automated Unit & Contract Suite (`npm test`)
- **Result:** **PASS — 15/15 suites, 40/40 tests, 0 failures**
- **Note:** Test duration (~65s) includes importing `src/firebase.ts` via `authApiClient.ts` (triggers Firestore memory cache fallback timer in Node CLI); assertions themselves execute in <1s.
- **Suites covered:**
  - `tests/reliability.test.ts`: VinaSheet `FORM-01` error propagation, effective-date VN PIT tax versioning, real DOCX/XLSX/PPTX roundtrips.
  - `tests/security_storage_ai.test.ts`: Storage key traversal/checksum/quota/SigV4, RS256 Firebase ID token verification & Meet RBAC, AI Gateway non-deprecated models & citation validation.
  - `tests/v32_v40_platform.test.ts`: `authApiClient` (401 refresh retry + error codes), 35/35 AI route parity & zero wildcard CORS, HMAC signed storage tokens & resumable chunks & IndexedDB byte storage, 5-scope workspace & org isolation & invites & access requests, connected object backlinks & workflows, 8 supervised agents & authorized diacritic-insensitive knowledge search, 12 template categories, safe PWA update guard, Basic 100GB quota & anti-self-referral & disabled paid checkout, NexoERP HMAC webhook + replay + idempotency + backoff, 75 registered tools.

## Firestore Security Rules (`npm run lint:rules`)
- **Result:** **PASS — 0 errors, 0 warnings** (`eslint firestore.rules` with `@firebase/eslint-plugin-security-rules`)
- **Deployment:** **PASS** — `firestore.rules` deployed live to `ai-studio-applet-webapp-13c4d` / `ai-studio-c73b21d8-9a66-475c-af4f-5b3f774d00b5`.
- **Pending manual/CI verification:** Live emulator execution of `firestore.rules.test.ts` requires Java 21 (configured via GitHub Actions `workflow_dispatch` job `firestore_rules_emulator`).
