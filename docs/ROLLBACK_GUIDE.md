# Rollback Guide (V4.5.1)

1. **Instant Commercial Kill-Switch (No Redeploy Needed Beyond Env Refresh):**
   - Payments: set `PAYMENT_LIVE_ENABLED=false` on Vercel.
   - Transactional Email: set `EMAIL_LIVE_ENABLED=false` on Vercel.
   - AI Gateway: remove `GEMINI_API_KEY` (app degrades honestly to local fallback / `503`).
   - Ephemeral storage safety: keep `STORAGE_ALLOW_EPHEMERAL_FALLBACK=false`.
2. **Vercel Instant Rollback:** In Vercel Dashboard → Deployments, promote the last known good `V4.5.0` deployment (`982ea9c67f4edd0ad61d04e1ba241c535d10da4e`).
3. **Smart PWA Cache Rollback:** V4.5.1 uses isolated cache IDs (`vinaoffice-shell-v451`, `vinaoffice-editors-v451`, `vinaoffice-vendors-v451`), allowing clean browser refresh without wiping IndexedDB user files.
4. **Firestore Rules Rollback:** Revert `firestore.rules` to the previous release version and redeploy rules via Firebase Console/CLI.
