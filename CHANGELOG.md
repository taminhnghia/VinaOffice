# CHANGELOG — VINAOFFICE AI

## 2026-12-23 — V4.3.0 Public Beta Candidate (Smart Workspace – Performance – Public Beta Readiness)

### Performance Engineering & Smart PWA Cache
- Extracted zero-dependency `src/utils/fileHelpers.ts` and repointed 17 lightweight modules away from `src/utils/officeIO.ts`, eliminating the `INEFFECTIVE_DYNAMIC_IMPORT` warning completely.
- Lazy-loaded `ProductionActivationCenterModal` in `src/App.tsx`.
- Upgraded `vite.config.ts` with selective PWA precaching (`vinaoffice-shell-v43`), bounded `runtimeCaching` (`vinaoffice-editors-v43` max 24, `vinaoffice-vendors-v43` max 20), tighter `manualChunks`, and `build.modulePreload.resolveDependencies` removing `vendor-pdf`, `vendor-office-io`, and `vendor-charts` from startup HTML (**`-3,229.47 kB`** eager JS).
- **Measured V4.2 → V4.3 build:** `vite build` `6.14s` → **`5.61s`** (`-8.6%`); PWA precache `153 entries (22,978.34 KiB)` → **`23 entries (2,415.52 KiB)`** (`-89.5%`); entry `index-*.js` `905.52 kB` (`237.61 kB` gzip) → **`862.44 kB`** (**`224.07 kB` gzip**).
- Added `getSmartPwaCacheSummary()` and `clearSafeRuntimeCaches()` in `src/utils/safePwaUpdate.ts` guaranteeing `preservedIndexedDb: true`.

### Security Guardrails & Privacy Diagnostics
- Added untrusted file import protections in `src/utils/fileHelpers.ts` and enforced them in `src/utils/officeIO.ts`: `25 MB` document limit, `15 MB` spreadsheet limit, `1,500` ZIP entries cap, `80 MB` decompressed cap, and path traversal (`..`) rejection.
- Added `src/utils/privacyDiagnostics.ts` (`schema: 'vinaoffice.diagnostics.v43'`) with recursive secret/content redaction (`includesDocumentContent: false`, `includesCredentials: false`).

### Smart Workspace, Universal Search, Smart Clipboard & Connected Workflows
- Extended `src/config/appNavigationGroups.ts` and `src/components/UnifiedAppShellNav.tsx` with `uiMode` (`Cơ bản`/`Chuyên sâu`), dashboard widget reorder/hide/restore, `Tìm nhanh Ctrl+K` trigger, `V4.3` badge, and safe PWA cache cleanup button.
- Created `src/services/universalSearchService.ts` (Vietnamese accent-insensitive global search across apps, 75 utilities, 12 template categories, `ownerUid`-isolated local drive files, and authorized work objects).
- Created `src/services/smartClipboardService.ts` (TSV/CSV parsing and explicit consent requirement before external AI uploads).
- Extended `src/services/connectedObjectsService.ts` with `WorkflowExecutionRecord` lifecycle helpers and honest `classifySignatureKind` (`cryptographic_digital_signature` vs `visual_stamp_only`).

### Tests & Documentation
- Added `tests/v43_workspace_perf_security.test.ts` and synced `tests/v41_contracts.test.ts`, `tests/v42_platform.test.ts`, and `tests/e2e/smoke.spec.ts` (`360×740` & `390×844` mobile overflow). Verified **29/29 suites, 61/61 tests PASS**, `typecheck` exit `0`, `lint:rules` `0` errors, `npm ci --dry-run` exit `0`.
- Created/updated all 15 V4.3 release documents in `docs/`, `CHANGELOG.md`, and `README.md`.

## 2026-12-22 — V4.2.0 Public Beta Candidate (Unified Productivity Experience)

### Release Baseline & Shell Unification
- Updated `package.json` metadata from `react-example@0.0.0` to `vinaoffice-ai@4.2.0`; synced `src/version.ts` and `/api/health` (`APP_DEPLOYMENT_VERSION = '4.2.0'`). Preserved `react-is@^19.0.0`, `esbuild@^0.28.0`, and `12 / 12` Vercel serverless function budget.
- Added root `README.md` documenting the 6 navigation groups, canonical `npm` workflow, and honest operating modes.
- Added `src/config/appNavigationGroups.ts` and `src/components/UnifiedAppShellNav.tsx` (6 groups: Productivity, Workspace, Connect, AI Studio, Utilities, Business; pinned favorites, recent tools, and beginner onboarding checklist) mounted in `src/App.tsx`.

### VinaDrive Vault V3 & Connected Workflow Security
- Extended `src/services/localIndexedDbStorage.ts` additively (100% V2-compatible): `tags`, `favorite`, `searchText`, `schemaVersion: 3`, diacritic-insensitive search, SHA-256 duplicate detection, persistent storage request, backup reminder tracking, and verified JSON backup restore (`skip` / `keep_both` / `overwrite`) with checksum enforcement.
- Surfaced Vault V3 controls directly inside `src/components/VinaDriveCloudView.tsx`.
- Added `filterAuthorizedRelations` to `src/services/connectedObjectsService.ts` so both endpoints of every relation are access-checked.

### Commercial Activation Center, Tests & Documentation
- Expanded `src/config/runtimeCapabilities.ts` and `src/components/ProductionActivationCenterModal.tsx` to cover all 10 explicit commercial services (`Gemini AI`, `Object Storage`, `Redis`, `TURN/SFU`, `Email`, `SMS`, `Payments`, `E-invoices`, `Enterprise SSO`, `NEXO ERP`) with per-service activation checklists while keeping paid services locked.
- Added `tests/v42_platform.test.ts` and updated `tests/v41_contracts.test.ts` + `tests/e2e/smoke.spec.ts` (mobile `390×844` overflow check). Verified **23/23 suites, 53/53 tests PASS**, `lint:rules` 0 errors, `npm ci --dry-run` exit 0, `vite build` 6.14s.
- Created/updated all 20 V4.2 release documents using the 8 honest status labels (`IMPLEMENTED`, `UNIT_TEST_VERIFIED`, `INTEGRATION_TEST_VERIFIED`, `E2E_VERIFIED`, `LIVE_VERIFIED`, `CONFIG_REQUIRED`, `BLOCKED`, `PLANNED`).

## 2026-12-22 — V4.1.0 Stable Pilot (Vercel First — Commercial Ready Later)

### P0 Build & Vercel Stability
- **Fixed Rolldown `react-is` error** (CI run `50783102981`): added `react-is@^19.0.0` (resolved `19.3.1` matching React 19 / Recharts 3.11.3).
- **Fixed Vercel `npm install` `ERESOLVE` error** (commit `2be9e16`): upgraded `esbuild` from `^0.25.0` to `^0.28.0` to satisfy `vite@8.4.2` (`peerOptional esbuild@"^0.27.0 || ^0.28.0"`) and `tsx@4.21.0`. Regenerated `package-lock.json` (`npm ci --dry-run` and fresh `npm install --dry-run` both exit 0).
- **Health endpoint & deployment metadata**: `/api/health` (both Vercel dispatcher and Express `server.ts`) now returns `version: "4.1.0"`, `commitSha`, `serverlessFunctionCount: 12`, `turn.configured`, and `operatingModes`.

### Operating Modes, Commercial Lock & Safe PWA
- Added `src/config/runtimeCapabilities.ts` (`LOCAL` / `CONNECTED` / `COMMERCIAL LOCK`) and `src/components/ProductionActivationCenterModal.tsx` wired into Admin CMS.
- Wired `src/components/SafePwaUpdateBanner.tsx` into `src/main.tsx` (`registerSW({ immediate: false })`) and `vite.config.ts` (`registerType: 'prompt'`, `cleanupOutdatedCaches: true`, `/api/*` excluded from navigation fallback).

### VinaDrive Local-First Vault V2
- Upgraded `src/services/localIndexedDbStorage.ts` (`vinaoffice_local_drive_v2`) with strict `ownerUid` + `workspaceScope` isolation, `renameLocalDriveFile`, `moveLocalDriveFile`, `versionHistory`, `verifyLocalDriveFileIntegrity`, `estimateBrowserStorageQuota`, `exportLocalDriveBackupJson`, and honest Vietnamese sync labels.
- Updated `src/components/VinaDriveCloudView.tsx` to remove the misleading `>380KB` index-only fake upload and `_info.txt` fallback download.

### AI API Contracts, Multimodal & Security
- Added `extractBase64MediaPart`, `stripBase64FromPayload`, and `runMultimodalAiInteraction` in `api/_lib/aiGateway.ts`.
- Fixed `ai/apex/translate` (`payload` / `entries` schema) and `ai/apex/nl2formula` (`query` schema); enforced strict `503 CONFIG_REQUIRED` (`processedByAi: false`) on unconfigured media/OCR/translate/diarize/audio routes.
- Added `isAuthorizedForStorageKey(actorUid, rawKey)` ownership verification on `POST /api/storage/sign`.
- Migrated 26 additional protected `fetch('/api/ai/...')` calls across 18 components to `authFetch`.

### VinaSlide Classic Mode
- Added `src/components/VinaSlideClassicToolbar.tsx` and `src/components/VinaSlideClassicSidebar.tsx` (LibreOffice Impress-style Classic Menu bar, Standard toolbar, collapsible `Slides` pane, docked `Properties` sidebar with vertical icon rail & Layout wireframes, Status Bar with Zoom slider, and `Ribbon ↔ Cổ điển` toggle matching VinaSheet).

## 2026-12-21 — V3.2–V4.0 Mega Full Upgrade

### Phase A — V3.2 Production Completion (CI/CD, API Parity, Storage, Security)
- **A1 CI/CD**: Generated `package-lock.json` (226 KB), updated `.github/workflows/ci.yml` with `workflow_dispatch`, deterministic `npm ci --legacy-peer-deps`, `typecheck`, `npm test`, `npm run lint:rules`, `npm run build`, and optional emulator/Playwright jobs. Preserved `.github/workflows/build-desktop-installers.yml`.
- **A2 API Parity (35/35 AI Routes)**: Added `api/_lib/aiRouteHandlers.ts` + single Hobby-safe Vercel dispatcher `api/ai/dispatch.ts` + explicit `vercel.json` rewrites covering all 28 missing AI routes plus `/api/health`, `/api/storage/status`, `/api/storage/sign`, `/api/meet/ice-config`, `/api/social/upload-media`, and `/api/webhooks/nexo-erp` (total Vercel functions: 12/12). Updated `api/ai/status.ts`.
- **A3 Storage**: Upgraded `api/_lib/storageAdapter.ts` with HMAC signed private access tokens, multi-chunk resumable sessions with SHA-256 verification, versioning, and trash/restore. Created `src/services/localIndexedDbStorage.ts` and `src/components/DriveStorageStatusBanner.tsx`.
- **A4 Security**: Removed wildcard `Access-Control-Allow-Origin: *` from `vercel.json`. Created `src/services/authApiClient.ts` (ID token attach + 401 refresh retry + standardized error codes) and migrated `src/services/storageAdapter.ts`, `VinaKnowledgeAndAutomatePanels.tsx`, `VinaMeetNotesModal.tsx`, and `VinaBookAddToPostModal.tsx`. Added optional Upstash Redis REST distributed rate-limit adapter in `api/_lib/auth.ts`. Hardened `firestore.rules` (VinaMeet waiting room/co-host/kick + `/organizations`, `/workspaces`, `/accessRequests`, `/erpSyncEvents`), verified `npm run lint:rules` 0 errors, and deployed live.

### Phase B–I — V3.3–V4.0 Modular Domain Engines
- **Phase B (Unified Workspace)**: Expanded `src/types/workspace.ts` & `src/components/UnifiedWorkspaceBar.tsx` to 5 scopes (`personal`, `company`, `department`, `project`, `shared`) + org switcher; integrated directly into `src/App.tsx` Hub. Added `src/services/workspaceService.ts`.
- **Phase C (Connected Objects)**: Added `src/services/connectedObjectsService.ts` with permission-aware backlinks and reusable workflow builders (Meeting→Minutes→Tasks→Approval, Customer→Quotation→Contract→Approval).
- **Phase D (Vina Intelligence)**: Added `src/services/vinaIntelligenceService.ts` (8 supervised agents requiring explicit confirmation, preview/apply/undo Copilot contract, diacritic-insensitive authorized VinaKnowledge search).
- **Phase F (Vietnamese Template Hub)**: Added `src/services/templateHubService.ts` (12 categories, versions, effective dates, legal-reference disclaimers). Preserved all 75 registered tools in `src/services/toolRegistry.ts`.
- **Phase G (Commercial Safety)**: Added `src/services/subscriptionService.ts` (entitlements with Basic = 100 GB, trial/grace lifecycle, anti-self-referral commission verification, no auto payout, paid Marketplace checkout disabled until payment gateway is active).
- **Phase H (NexoERP Gateway)**: Added `api/_lib/nexoErpGateway.ts` (HMAC-SHA256 webhook verification, 300s replay protection, idempotent queue, retry backoff, role mapping; status `BLOCKED` pending real NexoERP credentials).
- **Phase I (Safe PWA Update)**: Added `src/utils/safePwaUpdate.ts` preventing SW reloads from interrupting unsaved editor work.

### Phase J — Automated Verification
- Added `tests/v32_v40_platform.test.ts`; full suite `npm test` passed **15/15 suites, 40/40 tests**.

## 2026-12-21 — V3.1 Digital Workplace Reliability, Security & Unified Architecture

### Phase 1 — Production Data Storage Adapter (`REL-01`)
- Added `api/_lib/storageAdapter.ts` supporting S3/R2 SigV4 PUT uploads, Firebase Storage readiness checks, SHA-256 checksum validation, server-side quota reserve/release, key traversal sanitization, and rollback-capable legacy VinaBook media migration planning.
- Added client storage helper `src/services/storageAdapter.ts`.
- Upgraded `POST /api/social/upload-media` to report honest `503 CONFIG_REQUIRED` when durable storage is unconfigured (or explicit `durable: false` + `X-VinaOffice-Storage-Durable: false` header when `STORAGE_ALLOW_EPHEMERAL_FALLBACK=true`).
- Added `GET /api/storage/status` and updated `.env.example` with non-secret storage/auth/AI placeholders.

### Phase 2 — Security Hardening
- Added zero-IAM `api/_lib/auth.ts` verifying Firebase ID tokens (RS256 signature via Google public certs, `iss`, `aud`, `exp`, `iat`, `sub`), session revocation, strict CORS allowlist, sliding rate limits, daily quotas, Meet RBAC helpers, and structured audit log buffer.
- Hardened `server.ts` VinaMeet WebSocket (`meet:join` awaits ID token verification; never trusts client-supplied `userId`/`isHost`; adds `co_host`, `participant`, `guest` roles and room-level revocation on kick).
- Expanded `firestore.rules.test.ts` with cases 18–22 (two-account document isolation and VinaMeet RBAC hijacking attempts).

### Phase 3 — VinaSheet Reliability (`FORM-01`)
- Fixed `src/utils/formulaEngine.ts` so `#CYCLE!`, `#DIV/0!`, `#REF!`, `#VALUE!`, `#N/A`, `#NUM!`, `#NAME?`, `#CALC!`, and `#ERROR!` propagate strictly through unary ops, arithmetic, comparisons, `IF`, `IFS`, aggregates, and cross-sheet references (while keeping `IFERROR`, `IFNA`, `ISERROR`, `ISERR`, `ISNA` semantics intact).
- Added versioned effective-date VN PIT tax schedule helpers (`VN_PIT_POLICY_VERSIONS`, `getVnPitPolicyForDate`, `calculateVnPitTaxForDate`).
- Added `tests/reliability.test.ts` covering `FORM-01`, versioned tax schedules, and real DOCX/XLSX/PPTX roundtrips (`docx`, `mammoth`, `xlsx`, `jszip`).

### Phase 4 — Unified AI Gateway
- Added `api/_lib/aiGateway.ts` centralizing non-deprecated Gemini model registry, timeout/retry, daily quota, cost estimation, local fallback, and `verifyCitationsAgainstCorpus`.
- Upgraded `api/ai/knowledge.ts` to use the unified gateway, strict CORS allowlist, optional/enforced Firebase ID token auth, citation verification, and local fallback.
- Added `GET /api/ai/status` (both Express and Vercel serverless) and inventoried Express (35) vs Vercel serverless (7) AI route parity (28 routes pending serverless migration).

### Phase 5 — Unified Workspace
- Added `src/types/workspace.ts` (`personal`, `company`, `department`, `project` scopes + `resolveWorkspaceScopeForDoc`) and compact `src/components/UnifiedWorkspaceBar.tsx` reusing existing ecosystem shortcuts (Docs ↔ VinaMeet ↔ VinaTask ↔ VinaChat ↔ Approvals).

### Phase 6 — Commercial Website
- Updated `src/components/SalesLandingPage.tsx` to read utility counts dynamically from `getRegistryStats().total` (75), distinguish Local / Cloud / Hybrid-AI modes, soften unverified absolute claims, and add **VinaMeet, VinaSnap, VinaMood, and Nét Việt** to official copy and FAQ.
- Fixed contradictory unlimited cloud claim on the 100 GB Basic plan in `src/components/EnterpriseViews.tsx`.

### Phase 7 — CI, Testing & Documentation
- Added `.github/workflows/ci.yml`, `playwright.config.ts`, `tests/e2e/smoke.spec.ts`, `tests/security_storage_ai.test.ts`, and `tests/reliability.test.ts`.
- Verified **10 suites, 29/29 unit tests passing** (`npm test`).
- Updated `src/version.ts` (`3.1.0`), `docs/UPGRADE_PROGRESS.json`, `docs/TEST_RESULTS.md`, `docs/SECURITY_ARCHITECTURE.md`, `docs/PRODUCT_REGISTRY.md`, `docs/PRODUCTION_READINESS.md`, and `docs/NEXO_ERP_INTEGRATION_CONTRACT.md`.

## 2026-12-20 — V3.0 Master Audit, Security Hardening, Tool Registry & Core Tests

### Added
- **Phase 0 Audit & Ecosystem Docs:** `docs/audit/VINAOFFICE_FEATURE_INVENTORY.json` & `.md`, `docs/audit/VINAOFFICE_TECHNICAL_AUDIT.md`, `docs/audit/VINAOFFICE_UPGRADE_BACKLOG.md`, `docs/PRODUCT_REGISTRY.md`, `docs/TOOL_REGISTRY.md`, `docs/SECURITY_ARCHITECTURE.md`, `docs/UPGRADE_PROGRESS.json`.
- **Centralized Tool Registry Engine (`src/services/toolRegistry.ts`):** Pure TypeScript registry covering all ecosystem products, processing mode metadata (`local`/`cloud`/`hybrid`), Smart Tool Chains, Vietnamese diacritic-insensitive search, related tool lookup, and deep-link builder.
- **Automated Core Test Suite (`tests/core.test.ts`):** Runnable zero-dependency tests using `node:test` + `tsx --test` (`npm test`) covering `toolRegistry` integrity, `sanitizeDocumentHtml`, `formulaEngine`, `netVietEngine`, `vietnameseTextUtils`, and `wordToPdfEngine` pure helpers.

### Security & Reliability
- Added `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin` headers on Express responses (intentionally omitting `X-Frame-Options` for iframe preview compatibility).
- Added WebSocket `maxPayload: 2 * 1024 * 1024` (2 MB) cap on `/ws/collab`.
- Added tighter per-IP rate limiting for `/api/ai/*` (45 req/min) and `/api/social/upload-media` (20 req/min) alongside the existing 90 req/min `/api` limiter.
- Hardened `/api/social/media/:filename` with `path.resolve` + `path.sep` boundary verification and stricter HTTP `Range` bounds checking (`end < start` / `NaN`).
- Enriched `GET /api/health` with safe non-secret readiness telemetry (`uptimeSec`, `aiConfigured`, `activeMeetRooms`, `activeWsClients`).

### Earlier in Session (Preserved & Verified)
- Built **VinaMeet** unified group meeting room (`vina_meet_room`) with WebRTC mesh, collaborative 2D whiteboard, host-verified controls, waiting room, recording, and live minutes export.
- Fixed **VinaDoc → PDF** pagination engine (`buildOptionsFromWordPayload`, `resolveVinaDocPageBg`, spacer stripping, keep-with-next headings).
- Built **Word → PDF Studio** (`word_to_pdf`) and fixed `Eyebrow` warning handling.
- Fixed **VinaBook** image post flow and deployed updated Firestore rules.
