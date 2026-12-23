# Rollback Guide (V4.4.0 → V4.3.0)

## When to Roll Back
- Vercel build failure or `/api/health` fails to return `ok: true`.
- Unexpected regression in `.xlsx`/`.csv` import/export or Template Hub lazy-loading.

## Safe Rollback Steps
1. **Vercel Instant Rollback (zero rebuild):** In Vercel Dashboard → Deployments → select the verified V4.3.0 deployment (`f396e0814876fd73db585c0eea401eafb1e2eb58`) → **Promote to Production**.
2. **Git Revert (if needed):**
   - `git revert <v44-commit-sha>`
   - Re-run `npm ci --legacy-peer-deps --no-audit --no-fund && npm run typecheck && npm test && npm run build`.
3. **User Data Safety:** V4.4.0 uses additive metadata and never mutates or deletes user IndexedDB records (`vinaoffice_local_drive_v2`) or Firestore document schemas. PWA runtime cache cleanup only deletes CacheStorage entries.
4. **Firestore Rules:** V4.4.0 did **not** weaken or change live Firestore security rules schemas; no rules rollback is required.
