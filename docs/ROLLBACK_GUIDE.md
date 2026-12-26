# Rollback Guide (V4.6.0)

1. **Instant Commercial Kill-Switch:** Set `PAYMENT_LIVE_ENABLED=false` (or `PAYMENT_OWNER_APPROVED=false`) and `EMAIL_LIVE_ENABLED=false` on Vercel. Legitimate delayed webhooks for existing orders remain safely reconcilable under the separate webhook policy.
2. **Vercel Rollback:** Promote the previous stable deployment (`V4.5.1` ref commit `f3b7a23c47cb630dd4374557ca02d5507ff2542b`) in Vercel Dashboard.
3. **PWA Cache Rollback:** Isolated `v460` cache keys clean cleanly without touching IndexedDB user documents.
4. **Rules & Indexes Rollback:** Revert `firestore.rules` / `firestore.indexes.json` and redeploy via Firebase CLI/Console.
