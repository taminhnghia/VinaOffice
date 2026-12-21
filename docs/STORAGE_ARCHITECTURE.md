# Storage Architecture — VinaDrive & VinaBook Media (V4.0)

## Adapters Supported
1. **Cloudflare R2 / S3-Compatible (`r2_s3`)**: AWS SigV4 PUT uploads, SHA-256 integrity, server-side quota reserve/release.
2. **Firebase Storage (`firebase_storage`)**: Readiness checks & explicit missing-credential reporting.
3. **Local Dev Ephemeral (`ephemeral_local`)**: Opt-in only (`STORAGE_ALLOW_EPHEMERAL_FALLBACK=true`), marked `durable: false`.
4. **Browser IndexedDB Local-Only (`src/services/localIndexedDbStorage.ts`)**: Real byte-level persistence with SHA-256 checksums, versioning, trash/restore, usage counters, and safe in-memory fallback for restricted iframes.

## Security & Integrity Controls
- **No public URLs for private files**: `createSignedStorageToken` / `verifySignedStorageToken` issue HMAC-SHA256 expiring tokens (`STORAGE_SIGNING_SECRET`, timing-safe comparison).
- **Resumable chunk uploads**: `createResumableSession`, `appendResumableChunk`, `finalizeResumableSession`, `abortResumableSession` enforce owner binding, expiration, out-of-order reassembly, and final SHA-256 validation.
- **Key traversal protection**: `sanitizeStorageKey` rejects `..`, backslashes, control chars, and invalid characters.
- **Honest UI status**: `src/components/DriveStorageStatusBanner.tsx` displays `Durable Cloud` vs `CONFIG_REQUIRED / Local Only` and real quota usage without faking cloud uploads.
- **Legacy migration**: `planLegacyMediaMigration` & `rollbackMigrationManifest` provide dry-run checksummed manifests with rollback state tracking.

## Required Production Env Vars
- `STORAGE_PROVIDER` (`r2_s3` or `firebase_storage`)
- `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION`
- `STORAGE_SIGNING_SECRET` (required for private signed URLs)
- `STORAGE_MAX_UPLOAD_BYTES`, `STORAGE_USER_QUOTA_BYTES`
