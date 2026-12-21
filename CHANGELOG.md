# CHANGELOG — VINAOFFICE AI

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
