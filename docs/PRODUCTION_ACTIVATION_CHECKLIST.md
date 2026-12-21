# Production Activation Checklist — VinaOffice AI (V4.0)

External services are **intentionally not auto-activated**. Enable each item by setting the corresponding server-side environment variables in Vercel / hosting settings:

## 1. Live AI Gateway
- [ ] `GEMINI_API_KEY` (required for live AI across all 35 routes; without it app runs honest `local_fallback`)
- [ ] `AI_DAILY_QUOTA_PER_USER` (default: `100`)
- [ ] `AI_GATEWAY_DEFAULT_TIMEOUT_MS` (default: `20000`)

## 2. Durable Cloud Storage (VinaDrive & VinaBook Media)
- [ ] `STORAGE_PROVIDER` (`r2_s3` or `firebase_storage`)
- [ ] `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION` (for R2/S3)
- [ ] `STORAGE_SIGNING_SECRET` (random 32+ char secret for private HMAC signed URLs)
- [ ] `STORAGE_PUBLIC_BASE_URL` (only for intentionally public media buckets)
- [ ] Execute dry-run `planLegacyMediaMigration()` before deleting legacy temp media

## 3. Distributed Rate Limiting & Security
- [ ] `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (replaces per-instance memory buckets)
- [ ] `ALLOWED_ORIGINS` (comma-separated extra origins if hosting staging previews)

## 4. VinaMeet TURN / SFU Scaling
- [ ] `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL` (improves NAT traversal beyond STUN)

## 5. Payments & NexoERP (Currently Safely Disabled / Blocked)
- [ ] `PAYMENT_GATEWAY_PROVIDER` & `PAYMENT_WEBHOOK_SECRET` (enable only with server-side webhook verification)
- [ ] `NEXO_ERP_API_URL`, `NEXO_ERP_API_KEY`, `NEXO_ERP_WEBHOOK_SECRET` (obtain from NexoERP team)
