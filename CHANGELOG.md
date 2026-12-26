# Changelog — VinaOffice AI

## [4.7.0] - 2026-12-26 (CODE_COMPLETE_CANDIDATE)

### Added & Hardened
- **Fail-Closed Payment Repository Factory (`api/_lib/paymentRepositoryFactory.ts`):** removed unconditional default `MemoryPaymentRepository` usage across all payment endpoints. Production strictly returns `503` / `unavailable` without `FIREBASE_PROJECT_ID` and server-only credentials; memory storage is isolated strictly to `DEMO_MODE=true` or test runs.
- **Server-Only OAuth2 RS256 Token Provider (`api/_lib/firestoreAuthToken.ts`):** signs Google OAuth2 service-account JWT assertions via Node built-in `crypto` (zero new deps), caches & refreshes tokens 120s before expiry, and enforces HTTPS token host allowlisting.
- **Firestore Transaction Safety (`api/_lib/paymentRepository.ts`):** re-reads critical records inside transactions, enforces `currentDocument.updateTime` optimistic concurrency preconditions, runs bounded contention retry (max 3 attempts), and protects newer entitlement expiries.
- **Multi-Tenant Organization Billing RBAC (`api/_lib/orgAuthz.ts`):** enforces server-side membership and role separation (`owner`, `admin`, `finance_manager`, `manager`, `editor`, `member`) on checkout and billing actions.
- **Unified 6-State Admin Status & Real DB Probe:** added `AdminServiceStatus` (`NOT_CONFIGURED | CONFIGURED | VERIFIED | UNAVAILABLE | DISABLED | ACTIVE`), `GET /api/admin/health-probe`, `POST /api/payments/refund`, and the real DB check button inside `ProductionActivationCenterModal.tsx`. Never reports `VERIFIED` from env vars alone.
- **Interactive Demo Sandbox (`src/demo/demoEnvironment.ts`, `src/components/DemoModeBanner.tsx`):** added `DemoWorkspaceStore` CRUD/Vietnamese search/reset, `POST /api/demo/reset` (blocked with `403` outside demo mode), `finance_manager` user, and second org (`demo_org_nexo`).
- **AI Org Governance & i18n Parity (`src/services/aiConsentAndQuotaService.ts`, `src/i18n.ts`):** added `OrgAiPolicy`, `AiAuditRecord`, and `findMissingTranslations()` verifying 100% VI/EN parity.
- **CI, E2E & Version Sync:** bumped app, `/api/health`, `/api/master-data`, and Smart PWA cache to **`4.7.0` / `v470`** (preserving **`12/12`** serverless budget); added translation check, audit gate, artifact uploads in `.github/workflows/ci.yml`, and responsive viewports (`360/390/768/1280px`) in `tests/e2e/smoke.spec.ts`.

### Verification
- Automated tests: **`48/48` suites, `104/104` tests PASS** (`0` fail, `0` skipped).
- `npm ci --dry-run`, `typecheck`, VI/EN parity check, static Firestore rules lint, and `vite build` (`spreadsheetWorkerRuntime-*.js` emitted) **PASS**.
- Production dependency audit: **`0 critical, 0 high, 3 moderate`** (build-time PWA deps).
- Java 21 Firestore Emulator & live staging Playwright E2E remain **`BLOCKED`** in container; git push/live Vercel SHA check remain **`PENDING`**. Release state honestly remains **`CODE_COMPLETE_CANDIDATE`**.

## [4.6.0] - 2026-12-25 (CODE_COMPLETE_CANDIDATE)

### Added & Upgraded
- **Durable Payment Repository (`api/_lib/paymentRepository.ts` + `api/_lib/paymentStore.ts`):** `PaymentRepository` abstraction with `MemoryPaymentRepository` (demo/tests only) and `FirestorePaymentRepository` (transactional Firestore REST API v1 across all 8 collections: `paymentOrders`, `paymentEvents`, `paymentIdempotencyKeys`, `paymentTransactionReferences`, `subscriptionEntitlements`, `subscriptionHistory`, `paymentAuditLogs`, `paymentRefunds`).
- **8-Condition Checkout Gate & 9-Step Idempotency (`api/_lib/payosAdapter.ts`):** blocks real provider calls unless auth, org, server pricing, provider config, integration verification, verified durable repo, owner approval, and `PAYMENT_LIVE_ENABLED=true` all pass; namespaces idempotency by account; flags ambiguous timeouts as `reconciliation_required`; derives webhook event identity strictly from signed payload; handles cancel/webhook races safely.
- **Master Data & Isolated Demo (`src/config/masterData.ts`, `src/demo/demoEnvironment.ts`, `src/services/aiConsentAndQuotaService.ts`, `scripts/seed-master-data.mjs`):** centralized registries, non-destructive idempotent seed separating demo from production init, explicit `isDemoSample` AI labels, and document preservation policy after expiration.
- **NEXO Ecosystem Contracts (`api/_lib/ecosystemContracts.ts`):** independent locked adapter definitions for NEXO ERP, SOCIVI, BIZBOX, and TIM TECH HUB.
- **Firestore Indexes, Rules & CI:** added `firestore.indexes.json`, `firebase.json`, server-only rules for all 8 payment collections, synced `firebase-blueprint.json`, and pinned CI emulator/Playwright versions.
- **Smart PWA Cache & Budget:** bumped to `v460`; preserved exact **12/12 Vercel serverless functions budget**.

### Verification
- Automated tests: **42/42 suites, 89/89 tests PASS** (0 fail, 0 skipped).
- `npm ci --dry-run`, `typecheck`, static Firestore rules lint, and `vite build` PASS.
- Java 21 Firestore Emulator & live staging Playwright E2E remain `BLOCKED` in container; release state honestly remains `CODE_COMPLETE_CANDIDATE`.

## [4.5.1] - 2026-12-25 (STABLE_RELEASE_CANDIDATE)

### Security & Defect Closure
- Removed `process.env.VITE_GEMINI_API_KEY` server fallbacks from `api/ai/bilingual-contract.ts`, `api/ai/transcribe.ts`, `api/ai/tts.ts`, and `api/ai/tts-stream.ts`.
- Restored all missing server/runtime variables in `.env.example` with strict public (`VITE_`) vs server-only separation.
- Hardened `firestore.rules` with server-only write protection (`allow create, update, delete: if false`) for `paymentOrders`, `paymentEvents`, `subscriptionEntitlements`, and `paymentAuditLogs`; expanded adversarial tests in `firestore.rules.test.ts`.

### Real Service Integrations & Atomic Ledger (12/12 Serverless Budget Preserved)
- Added `api/_lib/readinessState.ts` implementing the explicit 8-state commercial readiness machine and owner/admin allowlist guard. Optional `TURN/LiveKit` and `NEXO ERP` no longer block standard Office `commercialReady`.
- Upgraded `api/_lib/emailAdapter.ts` with real Resend HTTPS REST API transport (`Idempotency-Key`, retries on `429`/`5xx`, sender domain allowlist, HTTPS-only URL sanitizer, hourly per-recipient rate limit, Firebase duplicate suppression, masked logging, honest `SMTP_TRANSPORT_UNAVAILABLE`).
- Added `api/_lib/paymentStore.ts` (atomic serialized ledger with rollback on partial failure, unique `orderCode`/`eventKey`/`providerTxRef`, refund workflow, manual reconciliation, audit logs).
- Upgraded `api/_lib/payosAdapter.ts` with real payOS v2 REST client calls, redirect origin allowlist, and honest readiness gating (`PAYMENT_LIVE_ENABLED` alone no longer implies `sandbox_ready`/`LIVE_ENABLED`).
- Wired protected dispatched routes inside `api/_lib/aiRouteHandlers.ts` + `vercel.json` rewrites: `POST /api/email/test`, `POST /api/payments/checkout`, `GET /api/payments/orders`, `POST /api/payments/orders/cancel`, `POST /api/payments/webhook/payos`, `POST /api/payments/reconcile`, `GET /api/admin/diagnostics`.
- Updated `ProductionActivationCenterModal.tsx` with 8-state badges, optional service labels, and owner-only `Gửi email thử` action; bumped Smart PWA caches to `v451`.

### Verification
- Automated tests: 39/39 suites, 84/84 tests PASS (0 failed, 0 skipped).
- Typecheck, static Firestore rules lint, `npm ci --dry-run`, and `vite build` PASS.
- Java 21 Firestore Emulator and live staging Playwright E2E remain `BLOCKED` in this container; classification honestly remains `STABLE_RELEASE_CANDIDATE`.

## [4.5.0] — 2026-12-23 (Stable Release Candidate)
### Security & Dependencies
- Pinned `"minimatch": "^11.0.12"` in `package.json` `overrides` (alongside `unzipper@^0.12.5` and `uuid@^11.1.1`) and synced `package-lock.json`; `npm audit --omit=dev` dropped from **4** to **3** (**0 Critical, 0 High, 3 Moderate** build-time PWA `glob` only).
- Aligned all seeded documents inside `firestore.rules.test.ts` with exact `firestore.rules` field names and enums (`shareMode: 'team_edit'`, `adminTier: 'super_admin'`, required fields on `documents`, `organizations`, `meetRooms`, `cmsConfig`).
- Added secret-free `.env.example` documenting Preview, Production, and optional Commercial environment variables.

### Spreadsheet Worker & Performance
- Added dedicated browser module Web Worker `src/workers/spreadsheetWorkerRuntime.ts` wired into `src/workers/spreadsheetWorker.ts` (emitted lazily as `dist/assets/spreadsheetWorkerRuntime-*.js`) with transferable `ArrayBuffer`, `AbortSignal` cancellation, timeout, and safe main-thread fallback.
- Bumped Smart PWA Cache to `v45` (`23 entries / 2,422.04 KiB`, zero IndexedDB impact).

### Commercial Infrastructure Readiness (Locked, Zero Auto-Activation)
- Added `api/_lib/payosAdapter.ts` (canonical ASCII-sorted HMAC-SHA256 checksum, `crypto.timingSafeEqual`, replay/idempotency checks, strict client-callback rejection, manual transfer reconciliation, renewal reminder windows).
- Added `api/_lib/emailAdapter.ts` (Resend/SMTP readiness check + 5 HTML-escaped branded Vietnamese templates, strictly `CONFIG_REQUIRED`).
- Added `src/utils/monitoringAdapter.ts` (bounded local ring buffer with automatic secret/email redaction; no paid SDK auto-loaded).
- Expanded `ProductionActivationCenterModal.tsx` with 10 explicit owner-controlled services (`OWNER_ACTIVATION_SERVICES`) and 12 read-only operational sections with zero fabricated metrics.
- Synchronized Express and Vercel `/api/health` to `4.5.0` (preserving `12/12` Vercel serverless functions) and added `tests/v45_hardening_commercial.test.ts` (**35/35 suites, 77/77 tests PASS**).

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
