# FEATURE AVAILABILITY MATRIX — VINAOFFICE AI V4.1

Allowed statuses: `VERIFIED_WORKING` | `IMPLEMENTED_NOT_TESTED` | `CONFIG_REQUIRED` | `PLANNED` | `BLOCKED`.

| Module / Capability | Mode | Status | Required Env Vars | Notes |
| --- | --- | --- | --- | --- |
| VinaDoc (DOCX import/export, Redline, templates) | LOCAL | `VERIFIED_WORKING` | None | Works offline in browser |
| VinaSheet (FORM-01 fixed, XLSX roundtrip, Classic/Ribbon) | LOCAL | `VERIFIED_WORKING` | None | 40+ baseline unit/reliability tests pass |
| VinaSlide (PPTX export, **Classic Impress Menu + Ribbon toggle**) | LOCAL | `VERIFIED_WORKING` | None | Classic toolbar, Slides pane, Properties sidebar & Status bar added in V4.1 |
| VinaPDF (merge/split/watermark/stamp/compare) | LOCAL | `VERIFIED_WORKING` | None | Client-side processing |
| Nét Việt & 75 Registered Utilities | LOCAL | `VERIFIED_WORKING` | None | Tool Registry count locked at 75 |
| VinaDrive Local-First Vault V2 (IndexedDB) | LOCAL | `VERIFIED_WORKING` | None | Account-isolated bytes, SHA-256, rename/move/versioning/trash/JSON backup |
| Safe PWA Update Banner (`registerType: 'prompt'`) | LOCAL | `VERIFIED_WORKING` | None | Never force-reloads dirty documents |
| Firebase Auth & Firestore Metadata Sync | CONNECTED | `VERIFIED_WORKING` | Existing Firebase client config | Hardened `firestore.rules` deployed live (0 lint errors) |
| Unified Workspace (5 scopes: Personal/Company/Dept/Project/Shared) | CONNECTED | `VERIFIED_WORKING` | Existing Firebase config | Integrated in Hub |
| VinaMeet Firestore Signaling + STUN Mesh | CONNECTED | `VERIFIED_WORKING` | None for pilot (~6 peers) | Express WS optional; Vercel uses Firestore signaling |
| VinaBook & VinaChat (metadata & messages) | CONNECTED | `VERIFIED_WORKING` | Existing Firebase config | Media upload durability depends on Object Storage |
| Vina AI Gateway (35/35 routes Vercel parity) | CONNECTED | `CONFIG_REQUIRED` | `GEMINI_API_KEY` | Strict `503 CONFIG_REQUIRED` for OCR/ID/audio/translate when unset |
| Admin Production Activation Center (read-only) | CONNECTED | `VERIFIED_WORKING` | None | Shows live `/api/health` version/SHA without exposing secrets |
| Durable Object Storage (R2 / S3 / Firebase Storage) | COMMERCIAL | `CONFIG_REQUIRED` | `STORAGE_PROVIDER`, `S3_*`, `STORAGE_SIGNING_SECRET` | Locked until provisioned & verified |
| Distributed Rate Limiting (Upstash Redis) | COMMERCIAL | `CONFIG_REQUIRED` | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Falls back to per-instance limiter |
| Managed TURN / SFU Scaling | COMMERCIAL | `CONFIG_REQUIRED` | `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL` | Needed for >6 video peers / strict NAT |
| Payment Gateway, E-Invoice & Affiliate Payouts | COMMERCIAL | `CONFIG_REQUIRED` | `PAYMENT_GATEWAY_PROVIDER`, `PAYMENT_WEBHOOK_SECRET`, `EINVOICE_API_URL` | Intentionally disabled; zero fake transactions |
| Transactional Email / SMS | COMMERCIAL | `CONFIG_REQUIRED` | `SMTP_OR_RESEND_API_KEY`, `SMS_GATEWAY_API_KEY` | Adapter planned for activation |
| Enterprise SSO (SAML / OIDC) | COMMERCIAL | `PLANNED` | `SSO_ISSUER_URL`, `SSO_CLIENT_ID`, `SSO_CLIENT_SECRET` | Post-pilot enterprise tier |
| NexoERP Live Gateway (HMAC Webhook) | COMMERCIAL | `BLOCKED` | `NEXO_ERP_API_URL`, `NEXO_ERP_API_KEY`, `NEXO_ERP_WEBHOOK_SECRET` | Awaiting official NexoERP credentials & API spec |
