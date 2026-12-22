# Storage Architecture — VinaDrive & VinaBook Media (V4.1 Stable Pilot)

## Adapters Supported
1. **Cloudflare R2 / S3-Compatible (`r2_s3`)**: AWS SigV4 PUT uploads, SHA-256 integrity, server-side quota reserve/release (locked until commercial activation).
2. **Firebase Storage (`firebase_storage`)**: Readiness checks & explicit missing-credential reporting.
3. **Local Dev Ephemeral (`ephemeral_local`)**: Opt-in only (`STORAGE_ALLOW_EPHEMERAL_FALLBACK=true`), marked `durable: false`.
4. **Browser IndexedDB Local-First Vault V2 (`vinaoffice_local_drive_v2` in `src/services/localIndexedDbStorage.ts`)**:
   - Full byte-for-byte storage (removed legacy `>380KB` index-only fake upload & `_info.txt` download fallback).
   - **Strict `ownerUid` + `workspaceScope` isolation**: signed-in accounts cannot read, rename, move, trash, delete, or export another account's local private files.
   - Supports `renameLocalDriveFile`, `moveLocalDriveFile`, `versionHistory` (up to 10 snapshots), trash/restore, `verifyLocalDriveFileIntegrity` (SHA-256), `estimateBrowserStorageQuota`, and `exportLocalDriveBackupJson`.
   - Honest sync state badges: `local_only`, `synced_cloud`, `pending_sync`, `memory_temp`, `config_required`, `upload_failed`.
   - Explicit warning that browser storage may be evicted if device storage runs low; memory fallback is never labeled persistent.

## Security & Integrity Controls
- **Prefix Ownership Verification on Signing**: `isAuthorizedForStorageKey(actorUid, rawKey)` in `POST /api/storage/sign` restricts signed tokens strictly to `users/${uid}/`, `drive/${uid}/`, and `vinabook/media/${uid}/` (`403 FORBIDDEN` on cross-account/traversal attempts).
- **No public URLs for private files**: `createSignedStorageToken` / `verifySignedStorageToken` issue HMAC-SHA256 expiring tokens (`STORAGE_SIGNING_SECRET`, timing-safe comparison).
- **Resumable chunk uploads**: `createResumableSession`, `appendResumableChunk`, `finalizeResumableSession`, `abortResumableSession` enforce owner binding, expiration, out-of-order reassembly, and final SHA-256 validation.
- **Key traversal protection**: `sanitizeStorageKey` rejects `..`, backslashes, control chars, and invalid characters.
- **Honest UI status**: `src/components/DriveStorageStatusBanner.tsx` displays `Durable Cloud` vs `CONFIG_REQUIRED / Local Only` and real quota usage without advertising unverified cloud capacity.
- **Legacy migration**: `planLegacyMediaMigration` & `rollbackMigrationManifest` provide dry-run checksummed manifests with rollback state tracking.

## Required Production Env Vars
- `STORAGE_PROVIDER` (`r2_s3` or `firebase_storage`)
- `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION`
- `STORAGE_SIGNING_SECRET` (required for private signed URLs)
- `STORAGE_MAX_UPLOAD_BYTES`, `STORAGE_USER_QUOTA_BYTES`
