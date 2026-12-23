# Changelog — VinaOffice AI

## [4.4.0] — 2026-12-23 (Stable Release Candidate)
### Security & Dependencies
- Upgraded `firebase` `13.4.0` → `13.5.1` (eliminating 4 `high` advisories across `firebase`, `@firebase/firestore`, `@firebase/firestore-compat`, `@grpc/grpc-js`).
- Removed vulnerable `xlsx@0.18.5` completely and migrated all 6 source files + unit tests to `exceljs@4.4.0` via `src/utils/safeXlsxAdapter.ts` and `src/workers/spreadsheetWorker.ts`.
- Added `package.json` `"overrides"` for `"unzipper": "^0.12.5"` and `"uuid": "^11.1.1"`.
- `npm audit --omit=dev` dropped from **9 (0 crit, 5 high, 4 mod)** to **4 (0 crit, 0 high, 4 mod build-time PWA only)**.
- Hardened spreadsheet parsing: size & ZIP-bomb/traversal checks, pure RFC-4180 Vietnamese UTF-8 CSV/TSV parser, full formula/VND/style/note/merge roundtrip, and explicit rejection of legacy binary `.xls` (BIFF8).
- Upgraded `firestore.rules.test.ts` from a static array into a runnable Vitest `@firebase/rules-unit-testing` adversarial suite (25 cases in `DIRTY_DOZEN_TESTS`).

### Performance & Reliability
- Extracted pure zero-asset `src/data/workspaceTemplateMeta.ts`, lazy-loaded `src/data/workspaceTemplates.ts` in `src/App.tsx`, and excluded `data-templates` from startup `modulePreload.resolveDependencies` (**-464.34 kB / -129.55 kB gzip** removed from initial HTML modulepreload).
- Vite build improved from `5.61s` to **`4.58s`**; Smart PWA Cache bumped to `v44` (`23 entries / 2,419.50 KiB`, zero IndexedDB impact).
- Fixed stale Express `/api/health` version drift (`4.1.0` → `4.4.0`) and synchronized non-secret `payment` & `sentry` status across Express and Vercel Serverless (`12/12` function budget preserved).

### Commercial Infrastructure Foundation (Zero Auto-Activation)
- Added provider-independent `src/services/paymentFoundationService.ts` (`payos`, `stripe`, `manual_bank_transfer`, server-authoritative pricing, coupons, HMAC-SHA256 webhook verification with `300s` replay window & idempotency, refunds, seat allocation, client callback rejection).
- Expanded `ProductionActivationCenterModal.tsx` with honest read-only tabs (`Hạ tầng`, `Người dùng & Tổ chức`, `Gói & Thanh toán`, `Lưu trữ & AI`, `Sự cố & Audit`) with zero fabricated metrics.
- Added `tests/v44_commercial_security.test.ts` (total suite now **32/32 suites, 70/70 tests PASS**).

## [4.3.0] — 2026-12-23 (Public Beta Candidate)
- Smart PWA Cache (`-89.5%` precache), Smart Workspace customization, permission-aware Universal Search, Smart Clipboard consent-first actions, and ZIP/file parsing safeguards.

## [4.2.0] — 2026-12-22 (Public Beta Candidate)
- 6-Group Unified Application Shell, VinaDrive Local-First Vault V3, 10-service read-only Production Activation Center.

## [4.1.0] — 2026-12-22 (Stable Pilot)
- Fixed Vercel/CI build (`react-is@^19.0.0`, `esbuild@^0.28.0`), Runtime Capabilities Registry, VinaDrive Local-First IndexedDB V2, VinaSlide Ribbon ↔ Classic toggle.
