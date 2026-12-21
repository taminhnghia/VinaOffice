# Roadmap V4.x — VinaOffice AI

## Near-Term (V4.1)
- Migrate remaining legacy modal `fetch('/api/ai/...')` calls incrementally to `src/services/authApiClient.ts`.
- Surface Connected Work Objects backlink panel inside VinaDoc, VinaSheet, VinaSlide, and VinaMeet modals.
- Wire `setUnsavedWorkFlag()` into editor dirty states and display a non-intrusive PWA update toast using `src/utils/safePwaUpdate.ts`.
- Split oversized legacy views (`App.tsx`, `VinaBookChatView.tsx`, `server.ts`) incrementally by domain feature slice.

## Mid-Term (V4.2)
- Organization Admin Drawer UI backed by deployed `/organizations` and `/workspaces/{id}/members` Firestore collections.
- Activate Cloudflare R2 / S3 durable storage + execute checksum-verified VinaBook legacy migration.
- Semantic vector index adapter for VinaKnowledge across authorized workspace corpora.
- Live Playwright E2E suite against dedicated staging project (2 independent accounts + 2 organizations).

## Enterprise & Ecosystem (V4.3+)
- Live NexoERP SSO, org/department sync, and webhook reconciliation once official API contract is delivered.
- Managed SFU integration for VinaMeet rooms > 6 simultaneous video participants.
- Verified payment gateway integration (VNPay/SePay/Stripe) enabling Marketplace checkout and manual-reviewed affiliate payouts.
- Evaluate Node 24 LTS runtime upgrade for `@firebase/*` engine alignment.
