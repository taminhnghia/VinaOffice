# VinaMail 360 — Changelog

## [5.0.0-alpha] - 2026-12-26
- Fixed **VinaMeet** mobile video centering across lobby preview, self tile, and remote peer tiles (`VinaMeetRoomModal.tsx`).
- Added **VinaMail 360** native module with 17 sub-centers, multi-account drag-drop manager, unified inbox, safe composer, smart search, automation rules engine, AI assistant (demo fenced), shared inbox collaboration, calendar ICS, contacts CSV/vCard + duplicate detector, tasks List/Kanban, attachment safety checks, templates/signatures, analytics, security/admin dashboard, and 16-service integration center.
- Added server-only `api/_lib/mailServer.ts` (OAuth2 PKCE, AES-256-GCM encryption, SSRF host blocking, bounded sync lock engine) wired through existing `/api/ai/dispatch` (exact **12/12** serverless budget preserved).
- Extended `firestore.rules` and `.env.example` for VinaMail 360.
