# Changelog

## `v4.8.0-rc.1` — VinaSheet Production Upgrade (2026-12-27)
> App version string (`package.json`, `src/version.ts`) remains `4.8.0` to preserve existing V4.1–V4.8 platform contracts and the `12/12` Vercel serverless function budget.

### Fixed
- Removed silent `80 × 14` truncation cap in `src/utils/officeIO.ts` and `src/utils/safeXlsxAdapter.ts`; oversized workbooks now fail loudly with typed `SpreadsheetImportError('MEMORY_LIMIT')`.
- Replaced naive `line.split(',')` / `lines.slice(0, 60)` CSV import in `src/components/ExcelEditor.tsx` with RFC-4180 parser + 8-step `CsvImportWizardModal`.
- Preserved leading-zero text IDs (e.g. `'000123'`) across CSV import, formula evaluation (`evaluateCell`), and XLSX export (`@` text format).
- Fixed `.github/workflows/ci.yml` pipelines masking failures by adding `set -o pipefail` and enabling `firestore_rules_emulator` on pushes/PRs.

### Added
- Schema v2 metadata (`cellMeta`, `fidelityWarnings`, `dateSystem`, `autoFilterRange`) and idempotent migration/formula classifier/incremental recalculation engine (`src/utils/vinasheetSchema.ts`).
- Chunked Firestore persistence (`src/services/vinasheetCloudSync.ts`): row-block chunking, atomic revision manifests, autosave state machine, durable offline mutation queue with idempotency keys & exponential backoff, conflict detection, and legacy dry-run migration helper.
- Hardened Firestore rules & composite indexes for `/documents/{docId}/sheetChunks` and `/documents/{docId}/revisions`.
- Customer Zero Social Master Data panel (`src/utils/socialMasterData.ts`, `src/components/spreadsheet/SocialMasterDataPanel.tsx`) inside VinaSheet with computed dashboard, duplicate publishing guard, `UNVERIFIED` external media flags, safe CSV export, and Google Sheets dry-run diff.
- Automated tests: `tests/vinasheet_production.test.ts` (`VS001–VS040`), `firestore.rules.test.ts` (`VS024–VS027`), and `tests/e2e/vinasheet.spec.ts`.
- Documentation: `docs/VINASHEET_PRODUCTION_UPGRADE.md`, `docs/VINASHEET_SCHEMA_MIGRATION.md`, `docs/VINASHEET_CUSTOMER_ZERO_ACCEPTANCE.md`, `docs/FIRESTORE_EMULATOR_REPORT.md`, `docs/VINASHEET_PERFORMANCE_REPORT.md`.

## `4.8.0` — VinaMail 360 Pro
- Real email engine foundation (OAuth2 + IMAP/SMTP TLS), AES-256-GCM key ring, SSRF/DNS-rebinding guards, durable job queue with distributed leases, standalone worker, setup/diagnostics UI, and comprehensive tests.
