# ROLLBACK GUIDE — VINAOFFICE AI V4.1

## 1. Vercel Frontend / Serverless Rollback (< 2 minutes)
1. Open Vercel Dashboard → Project `VinaOffice` → **Deployments**.
2. Locate the last known working deployment (e.g., baseline commit `bd7801ac949f706f393063bda208b980bf8cd9d7` or previous green production deployment).
3. Click **`...` → Promote to Production**.
4. Verify `https://www.vinaoffice.asia/api/health` responds HTTP 200 with expected `version`.

## 2. Git Rollback
```bash
git log --oneline -n 10
git revert <bad_commit_sha>
git push origin main
```

## 3. PWA Client Cache Recovery
- V4.1 uses `registerType: 'prompt'` with `cleanupOutdatedCaches: true` and excludes `/api/*` from navigation fallback.
- If a user's browser cached an older SW: open DevTools → Application → Service Workers → **Unregister** → hard reload (`Ctrl+Shift+R`).

## 4. Firestore Rules Rollback
- Previous rules remain tracked in Git (`git checkout <prev_sha> -- firestore.rules`).
- Redeploy via Firebase CLI / AI Studio Firebase deploy tool after confirming `npm run lint:rules` exits 0.

## 5. VinaDrive Local Data Safety
- Local-first files live in browser IndexedDB (`vinaoffice_local_drive_v2`), isolated by `ownerUid`.
- Rolling back app code does NOT delete user IndexedDB blobs. Users can always export JSON backups directly from VinaDrive.
