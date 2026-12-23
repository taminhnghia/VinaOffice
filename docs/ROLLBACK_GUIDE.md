# Rollback Guide — VinaOffice AI V4.5.0

1. **Vercel Instant Rollback (Fastest, <1 min):**
   Vercel Dashboard → Project → Deployments → select last known-good V4.4.0 deployment → **Promote to Production**.
2. **Feature Kill-Switches (No Redeploy Needed Beyond Env Refresh):**
   - Payments: set `PAYMENT_LIVE_ENABLED=false`
   - Email: set `EMAIL_LIVE_ENABLED=false`
   - AI live calls: unset `GEMINI_API_KEY` (reverts to local fallback / honest 503)
   - Cloud storage: unset `STORAGE_PROVIDER` (reverts to Local-First IndexedDB)
   - Monitoring forwarding: unset `SENTRY_DSN`
3. **PWA Cache Recovery:**
   Users can click safe runtime cache cleanup in Smart Workspace; Smart PWA Cache `v45` replaces `v44` cleanly without touching IndexedDB documents.
4. **Git Revert:**
   `git revert <v45-commit-sha>` and push to `main` (never force-push `main`).
5. **Firestore Rules:**
   Keep prior `firestore.rules` commit handy and redeploy only after running `npm run lint:rules` and Emulator tests.
