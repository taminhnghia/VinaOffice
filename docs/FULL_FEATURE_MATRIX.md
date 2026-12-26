# VinaOffice AI V4.6.0 — Full Feature & Availability Matrix

| Domain | Scope | Status |
| --- | --- | --- |
| Core Office | VinaDoc, VinaSheet (+ Web Worker), VinaSlide (Ribbon ↔ Classic), VinaPDF | VERIFIED_WORKING (Local-First) |
| Vietnamese Typing | Nét Việt (web-level helper, Telex/VNI/Unicode; NOT OS-level keyboard) | VERIFIED_WORKING |
| Utilities & Templates | 75 registered utilities, 12 template categories | VERIFIED_WORKING |
| Unified Workspace | Pinned apps, Recent docs, Universal Search, Ctrl+K, Tasks, Smart Clipboard | VERIFIED_WORKING |
| VinaOffice Connect | VinaBook, VinaChat, VinaCall, VinaMeet (STUN mesh), VinaSnap, VinaMood | VERIFIED_WORKING (STUN); TURN optional (`CONFIG_REQUIRED`) |
| Durable Payments | `PaymentRepository` (Memory for Demo/Test, `FirestorePaymentRepository` REST v1) | CODE_COMPLETE (live payOS & `PAYMENT_DB_VERIFIED` pending owner) |
| Transactional Email | Resend HTTPS REST API (5 VN templates, retry, rate limit, idempotency) | CODE_COMPLETE (live DNS/send pending owner) |
| Cloud Storage | `storageAdapter.ts` (SHA-256, quotas, signed tokens, versions, trash) | CODE_COMPLETE (durable bucket pending owner) |
| AI Gateway | 35 AI routes + consent contract + explicit `isDemoSample` label | CODE_COMPLETE (server `GEMINI_API_KEY` pending owner) |
| Demo Sandbox | `src/demo/demoEnvironment.ts` + `/api/demo/bootstrap` (403 in prod) | CODE_COMPLETE (live preview verification pending) |
| NEXO Ecosystem | Signed contracts for NEXO ERP, SOCIVI, BIZBOX, TIM TECH HUB | CODE_COMPLETE (all strictly locked until approved) |
