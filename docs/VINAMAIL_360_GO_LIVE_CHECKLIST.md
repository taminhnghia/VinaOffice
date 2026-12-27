# VinaMail 360 Pro (V4.8.0) — Production Go-Live Checklist

Do **not** mark any provider `PRODUCTION VERIFIED` until the corresponding live test passes with real authorized credentials.

## 1. Security & Secrets (Owner-Controlled)
- [ ] Generate strong AES-256-GCM key material (`>= 32` bytes) and set `MAIL_TOKEN_ENCRYPTION_KEYS` + `MAIL_TOKEN_ACTIVE_KEY_ID`.
- [ ] Set `CRON_SECRET`, `MAIL_WORKER_SECRET`, and `MAIL_WEBHOOK_SECRET` (random >= 32 bytes each).
- [ ] Confirm zero secrets are prefixed with `VITE_`.
- [ ] Keep `DEMO_MODE=false`, `VITE_DEMO_MODE=false`, and `MAIL_DEMO_ENABLED=false` in production.

## 2. Database & Rules Deployment
- [ ] Provision `FIREBASE_PROJECT_ID` + `FIREBASE_SERVICE_ACCOUNT_KEY` (or workload identity token).
- [ ] Run `firebase deploy --only firestore:rules,firestore:indexes` after running `npm run test:rules` in a Java 21 CI environment.
- [ ] Verify `/api/mail/setup-status` reports `CONFIGURED` for Firebase and Encryption.

## 3. OAuth & Provider Credentials
- [ ] Google Cloud: enable Gmail API, configure exact callback URL, set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`, complete sensitive-scope verification if public.
- [ ] Microsoft Entra ID: configure App Registration + exact callback URL, set `MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET` / `MICROSOFT_TENANT_ID`.
- [ ] Zoho Mail (optional): configure regional client + `ZOHO_CLIENT_ID` / `ZOHO_CLIENT_SECRET` / `ZOHO_REGION`.
- [ ] Object Storage (optional): configure `FIREBASE_STORAGE_BUCKET` or `R2_BUCKET_NAME` for large attachments.

## 4. Background Sync Worker
- [ ] Build & deploy `worker/Dockerfile` to Cloud Run / Fly.io / Railway / Render / VPS.
- [ ] Verify `GET /healthz` returns `200 OK`.
- [ ] Or configure Cron calling `POST /api/mail/jobs/run` with `Authorization: Bearer <CRON_SECRET>`.

## 5. Controlled Activation (Last Step)
- [ ] Run real end-to-end OAuth connect → sync → refresh → disconnect tests on a dedicated test mailbox.
- [ ] Test Generic IMAP/SMTP TLS connection against a real business mailbox.
- [ ] Only after explicit owner sign-off, set `MAIL_SYNC_ENABLED=true` and `MAIL_SEND_ENABLED=true`.
- [ ] Run Playwright E2E smoke suite (`tests/e2e/smoke.spec.ts`) against staging before promoting to `www.vinaoffice.asia`.
