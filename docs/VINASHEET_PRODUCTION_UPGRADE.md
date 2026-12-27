# VinaSheet Production Upgrade (`v4.8.0-rc.1`)

## 1. Executive Summary
This upgrade hardens **VinaSheet** (inside the existing VinaOffice AI app, keeping `package.json` and `APP_VERSION` at `4.8.0` for backward compatibility with V4.1–V4.8 contracts and the **12/12 Vercel serverless function budget**) to eliminate silent data truncation, leading-zero loss, naive CSV parsing, single-document Firestore payload limits, and unverified save states.

All existing modules (VinaMail 360 Pro, VinaDoc, VinaSlide, VinaMeet, payment & subscription security, CIP branding) are preserved untouched.

## 2. Root Causes Identified & Fixed
| Area | Previous Defect | Fix Implemented |
|---|---|---|
| XLSX Import | `officeIO.ts` hardcoded `{ maxRows: 80, maxCols: 14 }`; `safeXlsxAdapter.ts` silently sliced rows/cols | Raised defaults to **5,000 × 50 (250,000 cells)** with pre-flight dimension checks; throws typed `SpreadsheetImportError('MEMORY_LIMIT')` instead of silent truncation |
| CSV Import | `ExcelEditor.tsx` used `line.split(',')` and `lines.slice(0, 60)` | Replaced with RFC-4180 `parseCsvDetailed` + 8-step `CsvImportWizardModal` (BOM, quoted commas, `""`, multiline, delimiter auto/override, malformed quote & inconsistent column diagnostics, formula-injection guard, safe import into new sheet) |
| Type & ID Fidelity | Export blindly cast `/^-?\d+(\.\d+)?$/` strings to numbers, turning `'000123'` into `123`; `evaluateCell` coerced numeric strings | Added sparse `cellMeta` (`valueType`, `isTextForced`, `hyperlink`, `richText`, `calculationStatus`, `formulaEscaped`); leading-zero text IDs export with Excel `@` format and stay strings in formula evaluation |
| Worker Safety | No progress events, no typed error propagation | Upgraded `spreadsheetWorker.ts` & `spreadsheetWorkerRuntime.ts` with streaming progress, adaptive timeout (25s–90s), immediate worker termination on `AbortSignal`, and typed error codes |
| Cloud Persistence | Single Firestore doc cap (`940 KB`) rejected large sheets | Added `src/services/vinasheetCloudSync.ts`: row-block chunking (`100 rows/chunk`, `< 400 KB` target, `850 KB` hard ceiling), atomic revision manifests, missing-chunk/checksum guards, strict autosave state machine (`LOCAL_ONLY`, `OFFLINE`, `PENDING`, `SAVING`, `SAVED`, `FAILED`, `CONFLICT`), durable offline mutation queue with idempotency keys & exponential backoff, and non-destructive legacy migration dry-run |
| Security Rules | No rules for chunked spreadsheet subcollections | Added hardened `sheetChunks` and `revisions` rules under `/documents/{docId}` in `firestore.rules` + composite indexes in `firestore.indexes.json` |
| Customer Zero | No built-in Social Master Data review workflow | Added `src/utils/socialMasterData.ts` & `src/components/spreadsheet/SocialMasterDataPanel.tsx` inside VinaSheet (computed dashboard, duplicate publishing guard, `UNVERIFIED` external media markers, safe CSV export, Google Sheets dry-run diff) |
| CI Integrity | `| tee` masked non-zero exit codes; emulator only ran on manual dispatch | Added `set -o pipefail` on every `| tee` pipeline in `.github/workflows/ci.yml`, auto-triggered `firestore_rules_emulator` on push/PR, and added `tests/e2e/vinasheet.spec.ts` |

## 3. Honest Status & Blockers
- **Code & Automated Unit/Contract Tests:** Verified locally (`npm run typecheck`, `npm run lint:rules`, `npm test`, `npm run build`).
- **Live Pilot T01 Google Sheet (`1betcVzZf6d4fvKR1BTSj7lqFsyMfjtJB6pXvNgoIYzg`, tab `Pilot T01`):** **BLOCKED** — not accessed in this container; no `PILOT_T01_PASS` claimed.
- **Firestore Rules Emulator (Java 21):** **BLOCKED** in this container (no Java 21 runtime); configured to run automatically on GitHub Actions CI.
- **Playwright Chromium E2E:** **BLOCKED** in this container (no Chromium/Playwright binary or live staging auth); spec created at `tests/e2e/vinasheet.spec.ts`.
- **Git Commit / Push / PR:** **BLOCKED** in this container (no `.git` directory).
