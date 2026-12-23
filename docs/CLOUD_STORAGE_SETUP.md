# Cloud Storage Setup Guide — VinaOffice AI V4.5.0

Current mode: **Local-First IndexedDB** (byte-for-byte per-account isolated storage with SHA-256 checksums). No paid cloud bucket is activated automatically.

## Recommended Provider: Cloudflare R2 (or S3 / Firebase Storage)
1. Create a private bucket (disable public listing).
2. Configure strict CORS allowing only `https://www.vinaoffice.asia`.
3. Set server-only env vars in Vercel:
   `STORAGE_PROVIDER`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `STORAGE_SIGNING_SECRET`.
4. Verify `/api/storage/status` reports `configured: true, durable: true`.
5. Run 2-account isolation test on `/api/storage/sign` (`isAuthorizedForStorageKey` prevents cross-account signing).
6. **Rollback:** Unset `STORAGE_PROVIDER` in Vercel to revert cleanly to Local-First IndexedDB.
