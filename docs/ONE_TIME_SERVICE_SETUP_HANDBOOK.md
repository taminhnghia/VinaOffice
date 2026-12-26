# One-Time Service Setup Handbook (V4.6.0)

Zero paid services are auto-activated. Configure once when ready to Go Live:

1. **Vercel Hosting & Domain:** Connect GitHub repo, verify 12/12 functions, set server-only env vars, confirm `OWNER_ADMIN_EMAILS`. Rollback: Vercel Instant Rollback.
2. **Firebase Auth & Firestore:** Set `FIREBASE_PROJECT_ID`, deploy `firestore.rules` + `firestore.indexes.json`, run `npm run test:rules` (JDK 21), verify `FirestorePaymentRepository` probe before setting `PAYMENT_DB_VERIFIED=true`.
3. **Cloudflare R2 / Firebase Storage:** Set `FIREBASE_STORAGE_BUCKET`, `FIREBASE_STORAGE_SERVICE_ACCOUNT`, keep `STORAGE_ALLOW_EPHEMERAL_FALLBACK=false`. Verify `/api/storage/status` reports `durable: true`.
4. **Gemini AI Gateway:** Set server-only `GEMINI_API_KEY` (NEVER `VITE_GEMINI_API_KEY`), tune `AI_DAILY_QUOTA_PER_USER`.
5. **payOS (VietQR):** Set `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, test sandbox order + webhook + duplicate replay + refund, then enable `PAYMENT_INTEGRATION_VERIFIED=true`, `PAYMENT_OWNER_APPROVED=true`, `PAYMENT_LIVE_ENABLED=true`.
6. **Resend (Email):** Set `RESEND_API_KEY`, `MAIL_FROM_ADDRESS`, verify SPF/DKIM/DMARC, click **Gửi email thử (Chủ sở hữu)** (`POST /api/email/test`), then set `EMAIL_LIVE_ENABLED=true`.
7. **Upstash Redis:** Set `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` for distributed rate limits.
8. **Sentry (Optional):** Set `SENTRY_DSN` for redacted error tracking.
9. **TURN / LiveKit (Optional):** Set `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL` only for large meetings (>6 users).
10. **NEXO Ecosystem (Optional):** Set partner secrets for `NEXO_ERP`, `SOCIVI`, `BIZBOX`, `TIM_HUB` only after partner contracts are signed.
