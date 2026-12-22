# PILOT ACCEPTANCE TESTS — VINAOFFICE AI V4.1

| ID | Acceptance Scenario | Verification Layer | Status |
| --- | --- | --- | --- |
| PAT-01 | Clean `npm ci` / `npm install` on Vercel (zero `ERESOLVE`) | Simulated clean `/tmp` install dry-run (`exit 0`) | `VERIFIED_WORKING` |
| PAT-02 | Production Vite Build resolves `react-is` & Recharts | `vite build` (`compile_applet`) | `VERIFIED_WORKING` |
| PAT-03 | TypeScript strict check passes (`tsc --noEmit`) | `lint_applet` (`exit 0`) | `VERIFIED_WORKING` |
| PAT-04 | Firestore Security Rules lint passes | `npm run lint:rules` (`0 errors`) | `VERIFIED_WORKING` |
| PAT-05 | `GET /api/health` exposes `version: "4.1.0"`, `commitSha`, `serverlessFunctionCount: 12`, `operatingModes` | `tests/v41_contracts.test.ts` | `VERIFIED_WORKING` |
| PAT-06 | Commercial features locked (payment, payouts, durable cloud storage, ERP) | `tests/v41_contracts.test.ts` + `tests/v32_v40_platform.test.ts` | `VERIFIED_WORKING` |
| PAT-07 | All 28 dispatched AI routes accept frontend schemas & never fake OCR/audio/translate without key | `tests/v41_contracts.test.ts` | `VERIFIED_WORKING` |
| PAT-08 | `POST /api/storage/sign` rejects cross-account/traversal object keys | `tests/v41_contracts.test.ts` | `VERIFIED_WORKING` |
| PAT-09 | VinaDrive Local-First Vault isolates files by `ownerUid`, supports rename/move/version/integrity/backup | `tests/v41_contracts.test.ts` | `VERIFIED_WORKING` |
| PAT-10 | VinaDoc DOCX, VinaSheet XLSX (`FORM-01`), VinaSlide PPTX roundtrip | `tests/reliability.test.ts` | `VERIFIED_WORKING` |
| PAT-11 | VinaSlide Classic Menu & Ribbon toggle matches VinaSheet | Build + TypeScript + Dev Server | `VERIFIED_WORKING` |
| PAT-12 | Live Playwright E2E across 2 accounts on staging URL | `.github/workflows/ci.yml` (`workflow_dispatch`) | `IMPLEMENTED_NOT_TESTED` |
| PAT-13 | Live Firestore Rules Emulator execution (requires Java 21) | `.github/workflows/ci.yml` (`workflow_dispatch`) | `IMPLEMENTED_NOT_TESTED` |
| PAT-14 | Live Vercel production deployment check (`https://www.vinaoffice.asia/api/health`) | Manual check after GitHub push | `IMPLEMENTED_NOT_TESTED` |
