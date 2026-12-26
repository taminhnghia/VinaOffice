# Cloud Storage Setup Guide (V4.5.1)

- **Server Adapter:** `api/_lib/storageAdapter.ts`
- **Health Endpoint:** `GET /api/storage/status`

## Recommended Setup (Zero Paid Lock-in on Small Tier)
1. Configure `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, and server-only `FIREBASE_STORAGE_SERVICE_ACCOUNT` (or Cloudflare R2 via server-only signing variables).
2. Keep `STORAGE_ALLOW_EPHEMERAL_FALLBACK=false` in production so missing durable storage reports honestly instead of writing to ephemeral disk.
3. Enforce upload caps with `STORAGE_MAX_UPLOAD_BYTES` (default 100 MiB) and per-user quotas with `STORAGE_USER_QUOTA_BYTES` (default 1 GiB).
4. Keep `REQUIRE_AUTH_FOR_UPLOAD=true` on staging and production.
5. Verify cross-user isolation and clean deletion on staging before enabling commercial plans.
