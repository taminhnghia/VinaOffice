# Final Go-Live Checklist (V4.6.0)

- [ ] Push V4.6.0 and verify GitHub Actions CI passes (`typecheck`, `89+ tests`, `lint:rules`, `vite build`).
- [ ] Trigger CI `firestore_rules_emulator` (Java 21) and confirm 100% PASS.
- [ ] Deploy isolated Demo preview (`DEMO_MODE=true`) and run Playwright E2E across 360px, 390px, tablet, desktop.
- [ ] Configure server-only secrets on Vercel Production (`DEMO_MODE=false`).
- [ ] Verify durable `FirestorePaymentRepository` read/write/tx probe → set `PAYMENT_DB_VERIFIED=true`.
- [ ] Verify Resend domain + owner test email → set `EMAIL_LIVE_ENABLED=true`.
- [ ] Verify payOS sandbox checkout + webhook + refund → set `PAYMENT_INTEGRATION_VERIFIED=true`, `PAYMENT_OWNER_APPROVED=true`, `PAYMENT_LIVE_ENABLED=true`.
- [ ] Verify live `https://www.vinaoffice.asia/api/health` returns `4.6.0` matching GitHub `HEAD`.
- [ ] Verify Windows/macOS desktop artifacts from GitHub Actions release.
