# Backup & Restore Guide — VinaOffice AI V4.5.0

## User-Level Local Vault (VinaDrive IndexedDB V3)
- Users export full JSON backups containing SHA-256 checksums for every stored file.
- Restore supports conflict policies (`skip`, `overwrite`, `keep_both`) and rejects corrupted checksums.
- Smart PWA Cache cleanup (`clearSafeRuntimeCaches`) clears only stale CacheStorage entries and **never touches IndexedDB** or `localStorage`.

## Firestore Metadata & Commercial Data
1. Enable scheduled Firestore managed exports (requires Firebase Blaze plan; **not auto-enabled**).
2. Store exports in a separate private Cloud Storage bucket with versioning enabled.
3. Quarterly restore drill: restore into a **separate staging project** (never overwrite production database `ai-studio-c73b21d8-9a66-475c-af4f-5b3f774d00b5`).
4. Before any future `firestore.rules` change, back up the prior rules file and verify on the Java 21 Emulator first.
