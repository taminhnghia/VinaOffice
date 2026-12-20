# CHANGELOG — VINAOFFICE AI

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
