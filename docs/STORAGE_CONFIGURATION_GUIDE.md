# Storage Configuration Guide (V4.4.0)

- **Current Runtime Mode:** Local-First IndexedDB (`vinaoffice_local_drive_v2`), isolated per `ownerUid` + workspace with SHA-256 verification.
- **Commercial Object Storage Status:** `CONFIG_REQUIRED` (no paid storage service auto-activated).

## Supported Durable Providers
1. **Cloudflare R2** *(Recommended for lowest egress cost)*
2. **AWS S3 / S3-compatible**
3. **Firebase Storage**

## Required Server Environment Variables (Never Prefix with `VITE_`)
- `STORAGE_PROVIDER` (`r2` | `s3` | `firebase_storage`)
- `S3_ENDPOINT`
- `S3_BUCKET`
- `S3_ACCESS_KEY_ID`
- `S3_SECRET_ACCESS_KEY`
- `STORAGE_SIGNING_SECRET` (random >= 32 bytes for HMAC private file tokens)

## Activation Steps
1. Create a private bucket with strict CORS limited to `https://www.vinaoffice.asia` and preview origins.
2. Add environment variables in Vercel Project Settings (Production & Preview).
3. Verify `GET /api/storage/status` returns `durable: true`.
4. Run a 2-account smoke check confirming Account B cannot read or sign Account A's prefix.
5. Estimated external cost (external reference, not billed by this repo): Cloudflare R2 offers 10 GB/month free tier, then ~$0.015/GB-month with zero egress fee.
