# Owner Go-Live Guide (V4.5.1)

1. **Keep Current Safe Mode While Validating:** Deploy V4.5.1 with `PAYMENT_LIVE_ENABLED=false` and `EMAIL_LIVE_ENABLED=false`. Existing Local/Connected Office features continue operating with zero extra paid services.
2. **Set Server-Only Env Keys on Vercel:** Follow `docs/ENVIRONMENT_VARIABLES_GUIDE.md`. Start with `OWNER_ADMIN_EMAILS`, `FIREBASE_PROJECT_ID`, `GEMINI_API_KEY`, `UPSTASH_REDIS_REST_*`, and durable storage keys.
3. **Run Staging Gates:**
   - Execute `npm run test:rules` on JDK 21.
   - Execute Playwright smoke test against the Vercel Preview URL.
4. **Verify Email First:** Configure Resend + DNS SPF/DKIM/DMARC, sign in as owner, open *Trung tâm Kích hoạt Sản xuất*, click **Gửi email thử (Chủ sở hữu)** (`POST /api/email/test`), confirm receipt, then set `EMAIL_LIVE_ENABLED=true`.
5. **Verify payOS Second:** Configure payOS keys, run a small sandbox/test checkout, verify HMAC webhook activation + duplicate replay protection + refund workflow, confirm durable cross-instance payment ledger persistence, then set `PAYMENT_INTEGRATION_VERIFIED=true` and `PAYMENT_LIVE_ENABLED=true`.
6. **Optional Add-ons:** Only enable `TURN/LiveKit` (large meetings >6 users), `Sentry` (central error tracking), or `NEXO ERP` when business demand justifies cost.
